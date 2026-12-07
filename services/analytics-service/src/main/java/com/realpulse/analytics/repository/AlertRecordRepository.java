package com.realpulse.analytics.repository;

import com.realpulse.analytics.domain.AlertRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface AlertRecordRepository extends JpaRepository<AlertRecord, Long> {

    long countByDispatchedAtAfter(Instant after);

    long countByCityIgnoreCaseAndDispatchedAtAfter(String city, Instant after);
}
