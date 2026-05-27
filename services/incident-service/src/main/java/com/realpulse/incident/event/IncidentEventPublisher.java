package com.realpulse.incident.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class IncidentEventPublisher {

    public static final String TOPIC_CREATED = "incident.created";
    public static final String TOPIC_UPDATED = "incident.updated";

    private static final Logger log = LoggerFactory.getLogger(IncidentEventPublisher.class);

    private final KafkaTemplate<String, String> kafka;
    private final ObjectMapper mapper;

    public IncidentEventPublisher(KafkaTemplate<String, String> kafka, ObjectMapper mapper) {
        this.kafka = kafka;
        this.mapper = mapper;
    }

    public void publishCreated(IncidentEvent event) {
        send(TOPIC_CREATED, event);
    }

    public void publishUpdated(IncidentEvent event) {
        send(TOPIC_UPDATED, event);
    }

    private void send(String topic, IncidentEvent event) {
        try {
            String json = mapper.writeValueAsString(event);
            kafka.send(topic, String.valueOf(event.id()), json);
            log.info("Published {} event for incident {} to {}", event.eventType(), event.id(), topic);
        } catch (JsonProcessingException e) {
            log.error("Failed to serialize incident event {}", event.id(), e);
        }
    }
}
