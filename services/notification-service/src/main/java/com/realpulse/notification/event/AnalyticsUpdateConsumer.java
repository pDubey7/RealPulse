package com.realpulse.notification.event;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Consumes analytics.computed (pipeline 1, second hop) and pushes the fresh
 * analytics to browsers, so the dashboard and map never poll:
 *   /topic/heatmap/{city} and /topic/heatmap/all  -> GeoJSON heatmap
 *   /topic/stats/{city}   and /topic/stats/all    -> stats for 24h / 7d / 30d
 *   /topic/trending                               -> top-5 trending zones
 * Every message is an envelope {incidentId, city, trigger, computedAt, data}.
 */
@Component
public class AnalyticsUpdateConsumer {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsUpdateConsumer.class);

    private final ObjectMapper mapper;
    private final SimpMessagingTemplate ws;

    public AnalyticsUpdateConsumer(ObjectMapper mapper, SimpMessagingTemplate ws) {
        this.mapper = mapper;
        this.ws = ws;
    }

    @KafkaListener(topics = "analytics.computed", groupId = "notification-service")
    public void onAnalyticsComputed(String payload) {
        try {
            JsonNode root = mapper.readTree(payload);
            String citySlug = IncidentAlertConsumer.slug(root.path("city").asText(null));

            push("/topic/heatmap/" + citySlug, root, root.path("heatmap").path("city"));
            push("/topic/heatmap/all", root, root.path("heatmap").path("all"));
            push("/topic/stats/" + citySlug, root, root.path("stats").path("city"));
            push("/topic/stats/all", root, root.path("stats").path("all"));
            push("/topic/trending", root, root.path("trending"));
        } catch (Exception e) {
            log.error("Failed to handle analytics.computed payload", e);
        }
    }

    private void push(String destination, JsonNode root, JsonNode data) throws Exception {
        ObjectNode envelope = mapper.createObjectNode();
        envelope.set("incidentId", root.path("incidentId"));
        envelope.set("city", root.path("city"));
        envelope.set("trigger", root.path("trigger"));
        envelope.set("computedAt", root.path("computedAt"));
        envelope.set("data", data);
        ws.convertAndSend(destination, mapper.writeValueAsString(envelope));
    }
}
