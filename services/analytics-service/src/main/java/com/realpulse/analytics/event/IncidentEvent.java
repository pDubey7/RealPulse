package com.realpulse.analytics.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Mirror of the JSON published by incident-service. Unknown fields are ignored
 * so the two services can evolve independently.
 */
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
