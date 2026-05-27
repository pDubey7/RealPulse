package com.realpulse.analytics.repository;

import com.realpulse.analytics.domain.IncidentRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface IncidentRecordRepository extends JpaRepository<IncidentRecord, Long> {

    List<IncidentRecord> findByCreatedAtAfter(Instant after);

    List<IncidentRecord> findByCityIgnoreCase(String city);

    List<IncidentRecord> findByCityIgnoreCaseAndCreatedAtAfter(String city, Instant after);
}
