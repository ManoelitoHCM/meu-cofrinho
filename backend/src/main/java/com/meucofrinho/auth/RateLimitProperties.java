package com.meucofrinho.auth;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/**
 * Limite por IP nas rotas abertas de /auth (app.security.rate-limit).
 * maxRequests vale para login, cadastro e recuperação de senha; sessionMaxRequests, para renovação e saída,
 * que todo aparelho logado chama a cada 15 minutos e por isso precisam de mais folga (D-222).
 */
@Validated
@ConfigurationProperties(prefix = "app.security.rate-limit")
public record RateLimitProperties(
        @Positive int maxRequests,
        @Positive int sessionMaxRequests,
        @NotNull Duration window) {
}
