package com.meucofrinho.auth;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** Limite por IP nas rotas de login e cadastro (app.security.rate-limit). */
@Validated
@ConfigurationProperties(prefix = "app.security.rate-limit")
public record RateLimitProperties(
        @Positive int maxRequests,
        @NotNull Duration window) {
}
