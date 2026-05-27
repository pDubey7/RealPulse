package com.realpulse.incident.service;

import com.realpulse.incident.domain.Incident;
import com.realpulse.incident.domain.IncidentStatus;
import com.realpulse.incident.domain.IncidentType;
import com.realpulse.incident.domain.Severity;
import com.realpulse.incident.dto.IncidentDtos.*;
import com.realpulse.incident.event.IncidentEvent;
import com.realpulse.incident.event.IncidentEventPublisher;
import com.realpulse.incident.repository.IncidentRepository;
import com.realpulse.incident.repository.IncidentSpecifications;
import com.realpulse.incident.web.ApiException;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class IncidentService {

    private final IncidentRepository repo;
    private final IncidentEventPublisher publisher;

    public IncidentService(IncidentRepository repo, IncidentEventPublisher publisher) {
        this.repo = repo;
        this.publisher = publisher;
    }

    @Transactional
    @CacheEvict(value = "incidentList", allEntries = true)
    public IncidentDto create(CreateIncidentRequest req, String reporter) {
        Incident incident = new Incident();
        incident.setTitle(req.title());
        incident.setType(req.type());
        incident.setSeverity(req.severity());
        incident.setLatitude(req.latitude());
        incident.setLongitude(req.longitude());
        incident.setDescription(req.description());
        incident.setCity(req.city());
        incident.setImageUrl(req.imageUrl());
        incident.setReportedBy(reporter);
        incident.setStatus(IncidentStatus.REPORTED);
        Incident saved = repo.save(incident);
        publisher.publishCreated(IncidentEvent.of(saved, "CREATED"));
        return IncidentDto.from(saved);
    }

    @Cacheable(value = "incidentList",
            key = "T(java.util.Objects).hash(#type, #severity, #city, #from, #to, #page, #size)")
    @Transactional(readOnly = true)
    public PagedResponse<IncidentDto> list(IncidentType type, Severity severity, String city,
                                           Instant from, Instant to, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Incident> result = repo.findAll(
                IncidentSpecifications.withFilters(type, severity, city, from, to), pageable);
        return new PagedResponse<>(
                result.getContent().stream().map(IncidentDto::from).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast());
    }

    @Transactional(readOnly = true)
    public IncidentDto get(Long id) {
        Incident incident = repo.findById(id)
                .filter(i -> !i.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Incident not found"));
        return IncidentDto.from(incident);
    }

    @Transactional
    @CacheEvict(value = "incidentList", allEntries = true)
    public IncidentDto updateStatus(Long id, IncidentStatus status) {
        Incident incident = repo.findById(id)
                .filter(i -> !i.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Incident not found"));
        incident.setStatus(status);
        Incident saved = repo.save(incident);
        publisher.publishUpdated(IncidentEvent.of(saved, "UPDATED"));
        return IncidentDto.from(saved);
    }

    @Transactional
    @CacheEvict(value = "incidentList", allEntries = true)
    public void softDelete(Long id) {
        Incident incident = repo.findById(id)
                .filter(i -> !i.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Incident not found"));
        incident.setDeleted(true);
        Incident saved = repo.save(incident);
        publisher.publishUpdated(IncidentEvent.of(saved, "UPDATED"));
    }
}
