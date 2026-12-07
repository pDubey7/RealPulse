package com.realpulse.analytics.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.analytics.domain.IncidentRecord;
import com.realpulse.analytics.repository.IncidentRecordRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
public class IncidentEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(IncidentEventConsumer.class);

    private final IncidentRecordRepository repo;
    private final ObjectMapper mapper;
    private final AnalyticsPublisher publisher;

    public IncidentEventConsumer(IncidentRecordRepository repo, ObjectMapper mapper,
                                 AnalyticsPublisher publisher) {
        this.repo = repo;
        this.mapper = mapper;
        this.publisher = publisher;
    }

    @KafkaListener(topics = {"incident.created", "incident.updated"}, groupId = "analytics-service")
    public void onIncident(String payload) {
        try {
            IncidentEvent event = mapper.readValue(payload, IncidentEvent.class);
            upsert(event);
            // Evict caches, recompute this city's views and publish analytics.computed
            // (consumed by notification-service, which pushes it over WebSocket).
            publisher.recomputeAndPublish(event.id(), event.city(), "INCIDENT_" + event.eventType());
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
