package com.realpulse.analytics.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.analytics.service.AnalyticsService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.CacheManager;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * After the read model changes: evict the analytics caches, recompute the views
 * the dashboard shows for the affected city (and "all cities"), and publish them
 * as one analytics.computed event. Recomputing goes through the @Cacheable proxy,
 * so the fresh values are written back to Redis (cache warm-up on write).
 * notification-service consumes analytics.computed and pushes it over WebSocket.
 */
@Component
public class AnalyticsPublisher {

    public static final String TOPIC = "analytics.computed";
    private static final List<String> PERIODS = List.of("24h", "7d", "30d");
    private static final Logger log = LoggerFactory.getLogger(AnalyticsPublisher.class);

    private final AnalyticsService analytics;
    private final CacheManager cacheManager;
    private final KafkaTemplate<String, String> kafka;
    private final ObjectMapper mapper;

    public AnalyticsPublisher(AnalyticsService analytics, CacheManager cacheManager,
                              KafkaTemplate<String, String> kafka, ObjectMapper mapper) {
        this.analytics = analytics;
        this.cacheManager = cacheManager;
        this.kafka = kafka;
        this.mapper = mapper;
    }

    public void recomputeAndPublish(Long incidentId, String city, String trigger) throws Exception {
        evictCaches();

        Map<String, Object> statsCity = new LinkedHashMap<>();
        Map<String, Object> statsAll = new LinkedHashMap<>();
        for (String p : PERIODS) {
            statsCity.put(p, analytics.stats(city, p));
            statsAll.put(p, analytics.stats(null, p));
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("incidentId", incidentId);
        payload.put("city", city);
        payload.put("trigger", trigger);
        payload.put("computedAt", Instant.now().toString());
        payload.put("heatmap", Map.of("city", analytics.heatmap(city), "all", analytics.heatmap(null)));
        payload.put("stats", Map.of("city", statsCity, "all", statsAll));
        payload.put("trending", analytics.trending());

        kafka.send(TOPIC, city, mapper.writeValueAsString(payload));
        log.debug("Published {} for incident {} ({})", TOPIC, incidentId, trigger);
    }

    private void evictCaches() {
        for (String name : List.of("analytics:heatmap", "analytics:stats", "analytics:trending")) {
            var cache = cacheManager.getCache(name);
            if (cache != null) {
                cache.clear();
            }
        }
    }
}
