package com.realpulse.incident.dto;

import com.realpulse.incident.domain.Incident;
import com.realpulse.incident.domain.IncidentStatus;
import com.realpulse.incident.domain.IncidentType;
import com.realpulse.incident.domain.Severity;
import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.time.Instant;
import java.util.List;

public final class IncidentDtos {

    private IncidentDtos() {
    }

    public record CreateIncidentRequest(
            @NotBlank String title,
            @NotNull IncidentType type,
            @NotNull Severity severity,
            @Min(-90) @Max(90) double latitude,
            @Min(-180) @Max(180) double longitude,
            @Size(max = 2000) String description,
            @NotBlank String city,
            String imageUrl
    ) {
    }

    public record UpdateStatusRequest(
            @NotNull IncidentStatus status
    ) {
    }

    /** Cacheable list item (must be Serializable for Redis GenericJackson). */
    public record IncidentDto(
            Long id,
            String title,
            IncidentType type,
            Severity severity,
            double latitude,
            double longitude,
            String description,
            String city,
            String reportedBy,
            IncidentStatus status,
            String imageUrl,
            Instant createdAt,
            Instant updatedAt
    ) implements Serializable {

        public static IncidentDto from(Incident i) {
            return new IncidentDto(i.getId(), i.getTitle(), i.getType(), i.getSeverity(),
                    i.getLatitude(), i.getLongitude(), i.getDescription(), i.getCity(),
                    i.getReportedBy(), i.getStatus(), i.getImageUrl(),
                    i.getCreatedAt(), i.getUpdatedAt());
        }
    }

    public record PagedResponse<T>(
            List<T> content,
            int page,
            int size,
            long totalElements,
            int totalPages,
            boolean last
    ) implements Serializable {
    }
}
