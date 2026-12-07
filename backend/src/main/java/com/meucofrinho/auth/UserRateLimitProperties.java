package com.meucofrinho.auth;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** Limite de chamadas por usuário nas rotas com login (app.security.user-rate-limit). */
@Validated
@ConfigurationProperties(prefix = "app.security.user-rate-limit")
public record UserRateLimitProperties(
        @Positive int maxRequests,
        @NotNull Duration window) {
}
