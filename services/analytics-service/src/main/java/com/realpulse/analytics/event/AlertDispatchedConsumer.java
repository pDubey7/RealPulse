package com.realpulse.analytics.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.analytics.domain.AlertRecord;
import com.realpulse.analytics.repository.AlertRecordRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Second pipeline: notification-service -> alert.dispatched -> analytics.
 * Records each dispatched alert (idempotent upsert by incident id), then
 * republishes the city's analytics so "alerts dispatched" updates live.
 */
@Component
public class AlertDispatchedConsumer {

    private static final Logger log = LoggerFactory.getLogger(AlertDispatchedConsumer.class);

    private final AlertRecordRepository alerts;
    private final ObjectMapper mapper;
    private final AnalyticsPublisher publisher;

    public AlertDispatchedConsumer(AlertRecordRepository alerts, ObjectMapper mapper,
                                   AnalyticsPublisher publisher) {
        this.alerts = alerts;
        this.mapper = mapper;
        this.publisher = publisher;
    }

    @KafkaListener(topics = "alert.dispatched", groupId = "analytics-service")
    public void onAlertDispatched(String payload) {
        try {
            AlertDispatchedEvent event = mapper.readValue(payload, AlertDispatchedEvent.class);
            AlertRecord record = alerts.findById(event.incidentId()).orElseGet(AlertRecord::new);
            record.setIncidentId(event.incidentId());
            record.setCity(event.city());
            record.setSeverity(event.severity());
            record.setDispatchedAt(parse(event.dispatchedAt()));
            alerts.save(record);
            publisher.recomputeAndPublish(event.incidentId(), event.city(), "ALERT_DISPATCHED");
        } catch (Exception e) {
            log.error("Failed to process alert.dispatched payload: {}", payload, e);
        }
    }

    private Instant parse(String iso) {
        try {
            return iso == null ? Instant.now() : Instant.parse(iso);
        } catch (Exception e) {
            return Instant.now();
        }
    }
}
