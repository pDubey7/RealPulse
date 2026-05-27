package com.realpulse.notification.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.realpulse.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * Consumes incident.created and pushes real-time updates over STOMP:
 *   - every incident -> /topic/incidents (drives feed & map)
 *   - HIGH / CRITICAL -> /topic/alerts/{city} + persisted to the recent list
 */
@Component
public class IncidentAlertConsumer {

    private static final Logger log = LoggerFactory.getLogger(IncidentAlertConsumer.class);
    private static final Set<String> ALERT_SEVERITIES = Set.of("HIGH", "CRITICAL");

    private final ObjectMapper mapper;
    private final SimpMessagingTemplate ws;
    private final NotificationService notifications;

    public IncidentAlertConsumer(ObjectMapper mapper, SimpMessagingTemplate ws,
                                 NotificationService notifications) {
        this.mapper = mapper;
        this.ws = ws;
        this.notifications = notifications;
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
                ws.convertAndSend("/topic/alerts/" + citySlug, payload);
                notifications.recordAlert(payload);
                log.info("Dispatched {} alert for incident {} in {}",
                        event.severity(), event.id(), event.city());
            }
        } catch (Exception e) {
            log.error("Failed to handle incident.created payload: {}", payload, e);
        }
    }

    private String slug(String city) {
        return city == null ? "unknown" : city.trim().toLowerCase().replaceAll("\\s+", "-");
    }
}
