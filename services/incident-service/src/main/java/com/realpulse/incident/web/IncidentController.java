package com.realpulse.incident.web;

import com.realpulse.incident.domain.IncidentStatus;
import com.realpulse.incident.domain.IncidentType;
import com.realpulse.incident.domain.Severity;
import com.realpulse.incident.dto.IncidentDtos.*;
import com.realpulse.incident.service.IncidentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.Instant;

@RestController
@RequestMapping("/incidents")
public class IncidentController {

    private final IncidentService service;

    public IncidentController(IncidentService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<IncidentDto> create(@Valid @RequestBody CreateIncidentRequest req,
                                              Principal principal) {
        String reporter = principal != null ? principal.getName() : "anonymous";
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(req, reporter));
    }

    @GetMapping
    public ResponseEntity<PagedResponse<IncidentDto>> list(
            @RequestParam(required = false) IncidentType type,
            @RequestParam(required = false) Severity severity,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Integer limit) {
        // `limit` is a convenience alias used by the landing ticker (single page).
        int effectiveSize = limit != null ? limit : Math.min(size, 200);
        Instant fromTs = parseInstant(from);
        Instant toTs = parseInstant(to);
        return ResponseEntity.ok(service.list(type, severity, city, fromTs, toTs, page, effectiveSize));
    }

    @GetMapping("/{id}")
    public ResponseEntity<IncidentDto> get(@PathVariable Long id) {
        return ResponseEntity.ok(service.get(id));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<IncidentDto> updateStatus(@PathVariable Long id,
                                                    @Valid @RequestBody UpdateStatusRequest req) {
        return ResponseEntity.ok(service.updateStatus(id, req.status()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('OFFICIAL')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.softDelete(id);
        return ResponseEntity.noContent().build();
    }

    private Instant parseInstant(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Instant.parse(raw);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Invalid timestamp '" + raw + "'; expected ISO-8601 (e.g. 2026-05-01T00:00:00Z)");
        }
    }
}
