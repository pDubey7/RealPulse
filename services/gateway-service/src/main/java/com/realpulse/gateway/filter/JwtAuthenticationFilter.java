package com.realpulse.gateway.filter;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Enforces JWT auth at the edge. Public routes pass through untouched; protected
 * routes are validated by calling auth-service /auth/validate. On success the
 * resolved identity is forwarded downstream as X-User-* headers.
 */
@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    private final WebClient.Builder webClientBuilder;

    public JwtAuthenticationFilter(WebClient.Builder webClientBuilder) {
        this.webClientBuilder = webClientBuilder;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record ValidateResponse(boolean valid, Long userId, String email, String role) {
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        if (isPublic(request)) {
            return chain.filter(exchange);
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return unauthorized(exchange, "Missing or malformed Authorization header");
        }

        return webClientBuilder.build()
                .get()
                .uri("lb://auth-service/auth/validate")
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .onStatus(status -> status.value() == 401,
                        resp -> Mono.error(new SecurityException("invalid")))
                .bodyToMono(ValidateResponse.class)
                .flatMap(res -> {
                    if (!res.valid()) {
                        return unauthorized(exchange, "Invalid token");
                    }
                    ServerHttpRequest mutated = request.mutate()
                            .header("X-User-Email", res.email() == null ? "" : res.email())
                            .header("X-User-Role", res.role() == null ? "" : res.role())
                            .header("X-User-Id", res.userId() == null ? "" : String.valueOf(res.userId()))
                            .build();
                    return chain.filter(exchange.mutate().request(mutated).build());
                })
                .onErrorResume(e -> unauthorized(exchange, "Token validation failed"));
    }

    private boolean isPublic(ServerHttpRequest request) {
        String path = request.getURI().getPath();
        HttpMethod method = request.getMethod();

        if (method == HttpMethod.OPTIONS) {
            return true;
        }
        if (path.startsWith("/ws") || path.startsWith("/actuator")) {
            return true;
        }
        // Auth endpoints (login/register/refresh/validate) are open.
        if (path.startsWith("/api/auth/")) {
            return true;
        }
        // Analytics is public read-only data.
        if (path.startsWith("/api/analytics")) {
            return true;
        }
        // Recent notifications feed is public.
        if (path.startsWith("/api/notifications")) {
            return true;
        }
        // Browsing incidents is public; reporting / mutating requires auth.
        if (path.startsWith("/api/incidents") && method == HttpMethod.GET) {
            return true;
        }
        return false;
    }

    private Mono<Void> unauthorized(ServerWebExchange exchange, String message) {
        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = "{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"" + message + "\"}";
        var buffer = exchange.getResponse().bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return exchange.getResponse().writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        return -100; // run before the routing filter
    }
}
