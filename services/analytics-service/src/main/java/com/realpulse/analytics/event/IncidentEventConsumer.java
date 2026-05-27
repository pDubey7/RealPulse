package com.realpulse.analytics.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.analytics.domain.IncidentRecord;
import com.realpulse.analytics.repository.IncidentRecordRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.CacheManager;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
public class IncidentEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(IncidentEventConsumer.class);

    private final IncidentRecordRepository repo;
    private final ObjectMapper mapper;
    private final CacheManager cacheManager;
    private final KafkaTemplate<String, String> kafka;

    public IncidentEventConsumer(IncidentRecordRepository repo, ObjectMapper mapper,
                                 CacheManager cacheManager, KafkaTemplate<String, String> kafka) {
        this.repo = repo;
        this.mapper = mapper;
        this.cacheManager = cacheManager;
        this.kafka = kafka;
    }

    @KafkaListener(topics = {"incident.created", "incident.updated"}, groupId = "analytics-service")
    public void onIncident(String payload) {
        try {
            IncidentEvent event = mapper.readValue(payload, IncidentEvent.class);
            upsert(event);
            evictCaches();
            // Signal downstream that analytics state changed.
            kafka.send("analytics.computed", String.valueOf(event.id()),
                    "{\"incidentId\":" + event.id() + ",\"city\":\"" + event.city() + "\"}");
            log.debug("Processed {} event for incident {}", event.eventType(), event.id());
        } catch (Exception e) {
            log.error("Failed to process incident event: {}", payload, e);
        }
    }

    private void upsert(IncidentEvent e) {
        IncidentRecord record = repo.findById(e.id()).orElseGet(IncidentRecord::new);
        record.setId(e.id());
        record.setType(e.type());
        record.setSeverity(e.severity());
        record.setLatitude(e.latitude());
        record.setLongitude(e.longitude());
        record.setCity(e.city());
        record.setStatus(e.status());
        record.setCreatedAt(parse(e.createdAt(), Instant.now()));
        record.setUpdatedAt(parse(e.updatedAt(), record.getCreatedAt()));
        repo.save(record);
    }

    private void evictCaches() {
        clear("analytics:heatmap");
        clear("analytics:stats");
        clear("analytics:trending");
    }

    private void clear(String cacheName) {
        var cache = cacheManager.getCache(cacheName);
        if (cache != null) {
            cache.clear();
        }
    }

    private Instant parse(String iso, Instant fallback) {
        if (iso == null || iso.isBlank()) {
            return fallback;
        }
        try {
            return Instant.parse(iso);
        } catch (Exception ex) {
            return fallback;
        }
    }
}
