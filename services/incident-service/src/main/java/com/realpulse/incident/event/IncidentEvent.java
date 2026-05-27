package com.realpulse.incident.event;

import com.realpulse.incident.domain.Incident;

/**
 * Cross-service Kafka payload. Serialized to JSON and published as a String so
 * that consumers (analytics, notification) can deserialize without sharing a
 * class or relying on type headers.
 */
public record IncidentEvent(
        String eventType,   // CREATED | UPDATED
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
    public static IncidentEvent of(Incident i, String eventType) {
        return new IncidentEvent(
                eventType,
                i.getId(),
                i.getTitle(),
                i.getType().name(),
                i.getSeverity().name(),
                i.getLatitude(),
                i.getLongitude(),
                i.getDescription(),
                i.getCity(),
                i.getReportedBy(),
                i.getStatus().name(),
                i.getImageUrl(),
                i.getCreatedAt() == null ? null : i.getCreatedAt().toString(),
                i.getUpdatedAt() == null ? null : i.getUpdatedAt().toString()
        );
    }
}
