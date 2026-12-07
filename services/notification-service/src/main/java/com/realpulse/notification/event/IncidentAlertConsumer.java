package com.realpulse.notification.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Consumes incident.created and pushes real-time updates over STOMP:
 *   - every incident -> /topic/incidents (drives feed & map)
 *   - HIGH / CRITICAL -> /topic/alerts/{city} + persisted to the recent list
 *     + an alert.dispatched event (consumed by analytics-service)
 */
@Component
public class IncidentAlertConsumer {

    private static final Logger log = LoggerFactory.getLogger(IncidentAlertConsumer.class);
    private static final Set<String> ALERT_SEVERITIES = Set.of("HIGH", "CRITICAL");
    public static final String TOPIC_ALERT_DISPATCHED = "alert.dispatched";

    private final ObjectMapper mapper;
    private final SimpMessagingTemplate ws;
    private final NotificationService notifications;
    private final KafkaTemplate<String, String> kafka;

    public IncidentAlertConsumer(ObjectMapper mapper, SimpMessagingTemplate ws,
                                 NotificationService notifications, KafkaTemplate<String, String> kafka) {
        this.mapper = mapper;
        this.ws = ws;
        this.notifications = notifications;
        this.kafka = kafka;
    }

    @KafkaListener(topics = "incident.created", groupId = "notification-service")
    public void onIncidentCreated(String payload) {
        try {
            IncidentEvent event = mapper.readValue(payload, IncidentEvent.class);

            // Broadcast all new incidents to the global feed channel.
            ws.convertAndSend("/topic/incidents", payload);

            // High-priority incidents become city alerts and are persisted.
            if (event.severity() != null && ALERT_SEVERITIES.contains(event.severity().toUpperCase())) {
                String citySlug = slug(event.city());
                String destination = "/topic/alerts/" + citySlug;
                ws.convertAndSend(destination, payload);
                notifications.recordAlert(payload);
                publishDispatched(event, destination);
                log.info("Dispatched {} alert for incident {} in {}",
                        event.severity(), event.id(), event.city());
            }
        } catch (Exception e) {
            log.error("Failed to handle incident.created payload: {}", payload, e);
        }
    }

    /** Tells the rest of the system an alert actually went out (pipeline 2). */
    private void publishDispatched(IncidentEvent event, String destination) throws Exception {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("incidentId", event.id());
        out.put("city", event.city());
        out.put("severity", event.severity());
        out.put("destination", destination);
        out.put("dispatchedAt", Instant.now().toString());
        kafka.send(TOPIC_ALERT_DISPATCHED, String.valueOf(event.id()), mapper.writeValueAsString(out));
    }

    static String slug(String city) {
        return city == null ? "unknown" : city.trim().toLowerCase().replaceAll("\\s+", "-");
    }
}
