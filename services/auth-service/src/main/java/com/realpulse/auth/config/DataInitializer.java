package com.realpulse.auth.config;

import com.realpulse.auth.domain.Role;
import com.realpulse.auth.domain.User;
import com.realpulse.auth.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Seeds the two demo accounts on first boot. BCrypt hashes are generated at
 * runtime via the configured PasswordEncoder, which is more reliable than
 * hard-coding hashes in a SQL script.
 */
@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    @Bean
    CommandLineRunner seedDemoUsers(UserRepository users, PasswordEncoder encoder) {
        return args -> {
            seed(users, encoder, "Demo Citizen", "citizen@demo.com", "Demo@123", Role.CITIZEN);
            seed(users, encoder, "Demo Official", "official@demo.com", "Demo@123", Role.OFFICIAL);
        };
    }

    private void seed(UserRepository users, PasswordEncoder encoder,
                      String name, String email, String rawPassword, Role role) {
        if (!users.existsByEmail(email)) {
            users.save(new User(name, email, encoder.encode(rawPassword), role));
            log.info("Seeded demo user {} ({})", email, role);
        }
    }
}
