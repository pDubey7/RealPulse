package com.realpulse.notification.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record IncidentEvent(
        String eventType,
        Long id,
        String title,
        String type,
        String severity,
        double latitude,
        double longitude,
        String description,
        String city,
        String reportedBy,
        String status,
        String imageUrl,
        String createdAt,
        String updatedAt
) {
}
