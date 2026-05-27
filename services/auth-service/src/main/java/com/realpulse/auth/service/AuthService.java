package com.realpulse.auth.service;

import com.realpulse.auth.domain.RefreshToken;
import com.realpulse.auth.domain.Role;
import com.realpulse.auth.domain.User;
import com.realpulse.auth.dto.AuthDtos.*;
import com.realpulse.auth.repository.RefreshTokenRepository;
import com.realpulse.auth.repository.UserRepository;
import com.realpulse.auth.security.JwtService;
import com.realpulse.auth.web.ApiException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthService(UserRepository users, RefreshTokenRepository refreshTokens,
                       PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (users.existsByEmail(req.email().toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already registered");
        }
        Role role = req.role() == null ? Role.CITIZEN : req.role();
        User user = new User(req.name(), req.email().toLowerCase(), encoder.encode(req.password()), role);
        user = users.save(user);
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        User user = users.findByEmail(req.email().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));
        if (!encoder.matches(req.password(), user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest req) {
        final Claims claims;
        try {
            claims = jwt.parse(req.refreshToken());
        } catch (JwtException e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
        if (!"refresh".equals(claims.get("type", String.class))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Not a refresh token");
        }
        String jti = claims.getId();
        RefreshToken stored = refreshTokens.findByJti(jti)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token not recognized"));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token expired or revoked");
        }
        // Rotation: revoke the presented token, then mint a fresh pair.
        stored.setRevoked(true);
        refreshTokens.save(stored);

        User user = users.findById(stored.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
        return issueTokens(user);
    }

    @Transactional(readOnly = true)
    public ValidateResponse validate(String token) {
        try {
            Claims claims = jwt.parse(token);
            if (!"access".equals(claims.get("type", String.class))) {
                return new ValidateResponse(false, null, null, null);
            }
            Long uid = claims.get("uid", Number.class).longValue();
            Role role = Role.valueOf(claims.get("role", String.class));
            return new ValidateResponse(true, uid, claims.getSubject(), role);
        } catch (Exception e) {
            return new ValidateResponse(false, null, null, null);
        }
    }

    private AuthResponse issueTokens(User user) {
        String access = jwt.generateAccessToken(user);
        String jti = UUID.randomUUID().toString();
        String refresh = jwt.generateRefreshToken(user, jti);
        refreshTokens.save(new RefreshToken(jti, user.getId(),
                Instant.now().plusMillis(jwt.getRefreshTtlMs())));
        UserDto dto = new UserDto(user.getId(), user.getName(), user.getEmail(), user.getRole());
        return new AuthResponse(access, refresh, jwt.getAccessTtlMs() / 1000, dto);
    }
}
