package com.realpulse.analytics.service;

import com.realpulse.analytics.domain.IncidentRecord;
import com.realpulse.analytics.repository.AlertRecordRepository;
import com.realpulse.analytics.repository.IncidentRecordRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnalyticsService {

    private static final double CLUSTER_RADIUS_M = 500.0;
    /** The live heatmap covers recent incidents only, so its cost tracks the window, not all history. */
    private static final Duration HEATMAP_WINDOW = Duration.ofDays(7);

    private final IncidentRecordRepository repo;
    private final AlertRecordRepository alerts;

    public AnalyticsService(IncidentRecordRepository repo, AlertRecordRepository alerts) {
        this.repo = repo;
        this.alerts = alerts;
    }

    // ---------------------------------------------------------------- //
    //  Heatmap — GeoJSON FeatureCollection of 500m clusters             //
    // ---------------------------------------------------------------- //
    @Cacheable(value = "analytics:heatmap", key = "#city == null ? 'ALL' : #city.toLowerCase()")
    @Transactional(readOnly = true)
    public Map<String, Object> heatmap(String city) {
        List<IncidentRecord> records = filterRecords(city, Instant.now().minus(HEATMAP_WINDOW));

        List<Map<String, Object>> features = new ArrayList<>();
        boolean[] used = new boolean[records.size()];

        for (int i = 0; i < records.size(); i++) {
            if (used[i]) {
                continue;
            }
            IncidentRecord seed = records.get(i);
            List<IncidentRecord> cluster = new ArrayList<>();
            cluster.add(seed);
            used[i] = true;
            for (int j = i + 1; j < records.size(); j++) {
                if (used[j]) {
                    continue;
                }
                IncidentRecord other = records.get(j);
                if (GeoUtils.distanceMeters(seed.getLatitude(), seed.getLongitude(),
                        other.getLatitude(), other.getLongitude()) <= CLUSTER_RADIUS_M) {
                    cluster.add(other);
                    used[j] = true;
                }
            }
            features.add(clusterFeature(cluster));
        }

        Map<String, Object> fc = new LinkedHashMap<>();
        fc.put("type", "FeatureCollection");
        fc.put("features", features);
        return fc;
    }

    private Map<String, Object> clusterFeature(List<IncidentRecord> cluster) {
        double avgLat = cluster.stream().mapToDouble(IncidentRecord::getLatitude).average().orElse(0);
        double avgLng = cluster.stream().mapToDouble(IncidentRecord::getLongitude).average().orElse(0);
        int weight = cluster.stream().mapToInt(r -> severityWeight(r.getSeverity())).sum();
        String dominantSeverity = cluster.stream()
                .collect(Collectors.groupingBy(IncidentRecord::getSeverity, Collectors.counting()))
                .entrySet().stream().max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey).orElse("LOW");

        Map<String, Object> geometry = new LinkedHashMap<>();
        geometry.put("type", "Point");
        geometry.put("coordinates", List.of(avgLng, avgLat)); // GeoJSON is [lng, lat]

        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("count", cluster.size());
        properties.put("weight", weight);
        properties.put("intensity", Math.min(1.0, weight / 12.0));
        properties.put("dominantSeverity", dominantSeverity);
        properties.put("city", cluster.get(0).getCity());

        Map<String, Object> feature = new LinkedHashMap<>();
        feature.put("type", "Feature");
        feature.put("geometry", geometry);
        feature.put("properties", properties);
        return feature;
    }

    // ---------------------------------------------------------------- //
    //  City-level stats                                                 //
    // ---------------------------------------------------------------- //
    @Cacheable(value = "analytics:stats",
            key = "(#city == null ? 'ALL' : #city.toLowerCase()) + ':' + #period")
    @Transactional(readOnly = true)
    public Map<String, Object> stats(String city, String period) {
        Duration window = periodToDuration(period);
        Instant cutoff = Instant.now().minus(window);
        List<IncidentRecord> records = filterRecords(city, cutoff);

        Map<String, Long> byType = records.stream()
                .collect(Collectors.groupingBy(IncidentRecord::getType, Collectors.counting()));
        Map<String, Long> bySeverity = records.stream()
                .collect(Collectors.groupingBy(IncidentRecord::getSeverity, Collectors.counting()));
        Map<String, Long> byStatus = records.stream()
                .collect(Collectors.groupingBy(IncidentRecord::getStatus, Collectors.counting()));

        long criticalActive = records.stream()
                .filter(r -> "CRITICAL".equals(r.getSeverity()) && !"RESOLVED".equals(r.getStatus()))
                .count();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("city", city == null ? "ALL" : city);
        out.put("period", period);
        out.put("total", records.size());
        out.put("criticalActive", criticalActive);
        out.put("alertsDispatched", (city == null || city.isBlank())
                ? alerts.countByDispatchedAtAfter(cutoff)
                : alerts.countByCityIgnoreCaseAndDispatchedAtAfter(city, cutoff));
        out.put("byType", byType);
        out.put("bySeverity", bySeverity);
        out.put("byStatus", byStatus);
        out.put("trend", buildTrend(records, period));
        return out;
    }

    private List<Map<String, Object>> buildTrend(List<IncidentRecord> records, String period) {
        boolean hourly = "24h".equalsIgnoreCase(period);
        int buckets = hourly ? 24 : ("30d".equalsIgnoreCase(period) ? 30 : 7);
        ChronoUnit unit = hourly ? ChronoUnit.HOURS : ChronoUnit.DAYS;

        Instant now = Instant.now();
        long[] counts = new long[buckets];
        for (IncidentRecord r : records) {
            long ago = unit.between(r.getCreatedAt(), now);
            if (ago >= 0 && ago < buckets) {
                counts[buckets - 1 - (int) ago]++;
            }
        }

        List<Map<String, Object>> trend = new ArrayList<>();
        for (int i = 0; i < buckets; i++) {
            Instant ts = now.minus(buckets - 1 - i, unit).truncatedTo(unit);
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("label", hourly
                    ? String.format("%02d:00", ts.atZone(ZoneOffset.UTC).getHour())
                    : ts.atZone(ZoneOffset.UTC).toLocalDate().toString());
            point.put("count", counts[i]);
            trend.add(point);
        }
        return trend;
    }

    // ---------------------------------------------------------------- //
    //  Trending zones — top 5 active grid cells with delta              //
    // ---------------------------------------------------------------- //
    @Cacheable(value = "analytics:trending", key = "'global'")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> trending() {
        Instant now = Instant.now();
        Instant windowStart = now.minus(Duration.ofDays(7));
        Instant midpoint = now.minus(Duration.ofDays(3).plusHours(12));
        List<IncidentRecord> records = repo.findByCreatedAtAfter(windowStart);

        // Bucket by ~5km grid cell.
        Map<String, List<IncidentRecord>> cells = records.stream()
                .collect(Collectors.groupingBy(this::cellKey));

        List<Map<String, Object>> zones = new ArrayList<>();
        for (var entry : cells.entrySet()) {
            List<IncidentRecord> cell = entry.getValue();
            long recent = cell.stream().filter(r -> r.getCreatedAt().isAfter(midpoint)).count();
            long previous = cell.size() - recent;
            double avgLat = cell.stream().mapToDouble(IncidentRecord::getLatitude).average().orElse(0);
            double avgLng = cell.stream().mapToDouble(IncidentRecord::getLongitude).average().orElse(0);

            Map<String, Object> zone = new LinkedHashMap<>();
            zone.put("zone", cell.get(0).getCity() + " · " + entry.getKey());
            zone.put("city", cell.get(0).getCity());
            zone.put("count", cell.size());
            zone.put("delta", recent - previous);
            zone.put("latitude", avgLat);
            zone.put("longitude", avgLng);
            zones.add(zone);
        }
        zones.sort(Comparator.comparingInt((Map<String, Object> z) -> (Integer) z.get("count")).reversed());
        return zones.stream().limit(5).toList();
    }

    // ---------------------------------------------------------------- //
    //  Helpers                                                          //
    // ---------------------------------------------------------------- //
    private List<IncidentRecord> filterRecords(String city, Instant cutoff) {
        if (city == null || city.isBlank()) {
            return repo.findByCreatedAtAfter(cutoff);
        }
        return repo.findByCityIgnoreCaseAndCreatedAtAfter(city, cutoff);
    }

    private String cellKey(IncidentRecord r) {
        double lat = Math.round(r.getLatitude() / 0.05) * 0.05;
        double lng = Math.round(r.getLongitude() / 0.05) * 0.05;
        return String.format("%.2f,%.2f", lat, lng);
    }

    private int severityWeight(String severity) {
        return switch (severity) {
            case "CRITICAL" -> 8;
            case "HIGH" -> 4;
            case "MEDIUM" -> 2;
            default -> 1;
        };
    }

    private Duration periodToDuration(String period) {
        if (period == null) {
            return Duration.ofHours(24);
        }
        return switch (period.toLowerCase()) {
            case "7d" -> Duration.ofDays(7);
            case "30d" -> Duration.ofDays(30);
            default -> Duration.ofHours(24);
        };
    }
}
