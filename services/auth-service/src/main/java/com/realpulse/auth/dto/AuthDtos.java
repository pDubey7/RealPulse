package com.realpulse.auth.dto;

import com.realpulse.auth.domain.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request/response payloads for the auth API, grouped as nested records.
 */
public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank String name,
            @Email @NotBlank String email,
            @NotBlank @Size(min = 6, message = "password must be at least 6 characters") String password,
            Role role
    ) {
    }

    public record LoginRequest(
            @Email @NotBlank String email,
            @NotBlank String password
    ) {
    }

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {
    }

    public record UserDto(
            Long id,
            String name,
            String email,
            Role role
    ) {
    }

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            long expiresIn,
            UserDto user
    ) {
    }

    public record ValidateResponse(
            boolean valid,
            Long userId,
            String email,
            Role role
    ) {
    }
}
