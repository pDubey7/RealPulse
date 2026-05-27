package com.realpulse.incident.config;

import com.realpulse.incident.domain.Incident;
import com.realpulse.incident.domain.IncidentStatus;
import com.realpulse.incident.domain.IncidentType;
import com.realpulse.incident.domain.Severity;
import com.realpulse.incident.event.IncidentEvent;
import com.realpulse.incident.event.IncidentEventPublisher;
import com.realpulse.incident.repository.IncidentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Random;

/**
 * Seeds 50 realistic incidents across Mumbai, Delhi and Bangalore on first boot
 * (only when the table is empty), then republishes them to Kafka so the
 * analytics and notification services hydrate immediately.
 */
@Configuration
public class DataSeeder {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private record City(String name, double lat, double lng) {
    }

    private static final List<City> CITIES = List.of(
            new City("Mumbai", 19.0760, 72.8777),
            new City("Delhi", 28.6139, 77.2090),
            new City("Bangalore", 12.9716, 77.5946));

    private static final IncidentType[] TYPES = IncidentType.values();
    private static final Severity[] SEVERITIES = Severity.values();
    private static final IncidentStatus[] STATUSES = IncidentStatus.values();

    private static final String[] TITLE_TEMPLATES = {
            "Major %s reported near %s",
            "%s incident disrupting traffic in %s",
            "Citizens report %s in central %s",
            "Emergency: %s escalating in %s",
            "Ongoing %s situation in %s"
    };

    @Bean
    ApplicationRunner seedIncidents(IncidentRepository repo, IncidentEventPublisher publisher) {
        return args -> {
            if (repo.count() > 0) {
                log.info("Incident table already populated ({} rows) — skipping seed", repo.count());
                return;
            }
            Random rnd = new Random(42); // deterministic demo data
            Instant now = Instant.now();
            for (int i = 0; i < 50; i++) {
                City city = CITIES.get(rnd.nextInt(CITIES.size()));
                IncidentType type = TYPES[rnd.nextInt(TYPES.length)];
                Severity severity = SEVERITIES[rnd.nextInt(SEVERITIES.length)];
                IncidentStatus status = STATUSES[rnd.nextInt(STATUSES.length)];

                Incident incident = new Incident();
                incident.setTitle(String.format(
                        TITLE_TEMPLATES[rnd.nextInt(TITLE_TEMPLATES.length)],
                        humanize(type), city.name()));
                incident.setType(type);
                incident.setSeverity(severity);
                incident.setLatitude(jitter(city.lat(), rnd));
                incident.setLongitude(jitter(city.lng(), rnd));
                incident.setDescription("Auto-seeded demo incident #" + (i + 1)
                        + " — " + humanize(type) + " of " + severity + " severity in " + city.name() + ".");
                incident.setCity(city.name());
                incident.setReportedBy(rnd.nextBoolean() ? "citizen@demo.com" : "official@demo.com");
                incident.setStatus(status);
                // Spread across the last 7 days
                Instant created = now.minus(rnd.nextInt(7 * 24 * 60), ChronoUnit.MINUTES);
                incident.setCreatedAt(created);
                incident.setUpdatedAt(created);

                Incident saved = repo.save(incident);
                publisher.publishCreated(IncidentEvent.of(saved, "CREATED"));
            }
            log.info("Seeded 50 demo incidents across {} cities and published to Kafka", CITIES.size());
        };
    }

    private static double jitter(double base, Random rnd) {
        return base + (rnd.nextDouble() - 0.5) * 0.12; // ~ +/- 6km spread
    }

    private static String humanize(IncidentType type) {
        return switch (type) {
            case FIRE -> "fire";
            case FLOOD -> "flood";
            case ACCIDENT -> "accident";
            case POWER_OUTAGE -> "power outage";
            case CRIME -> "crime";
            case OTHER -> "incident";
        };
    }
}
