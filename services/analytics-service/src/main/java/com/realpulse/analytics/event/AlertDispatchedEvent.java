package com.realpulse.analytics.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Mirror of the alert.dispatched JSON published by notification-service. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AlertDispatchedEvent(
        Long incidentId,
        String city,
        String severity,
        String destination,
        String dispatchedAt
) {
}
