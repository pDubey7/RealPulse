package com.realpulse.analytics.domain;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * One row per alert that notification-service actually dispatched (consumed from
 * the alert.dispatched topic). Keyed by incident id, so redelivery is idempotent.
 */
@Entity
@Table(name = "alert_records", indexes = {
        @Index(name = "idx_alert_dispatched", columnList = "dispatched_at")
})
public class AlertRecord {

    @Id
    @Column(name = "incident_id")
    private Long incidentId;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false, length = 20)
    private String severity;

    @Column(name = "dispatched_at", nullable = false)
    private Instant dispatchedAt;

    public Long getIncidentId() { return incidentId; }
    public void setIncidentId(Long incidentId) { this.incidentId = incidentId; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public Instant getDispatchedAt() { return dispatchedAt; }
    public void setDispatchedAt(Instant dispatchedAt) { this.dispatchedAt = dispatchedAt; }
}
