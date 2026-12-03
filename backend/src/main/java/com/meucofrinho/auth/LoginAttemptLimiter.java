package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Bloqueia o login de um e-mail por 15 minutos depois de 5 senhas erradas seguidas.
 * Protege contra quem tenta adivinhar a senha de uma conta testando milhares de opções.
 *
 * Guarda as tentativas em memória: serve enquanto a API roda numa instância só.
 * Com várias instâncias, cada uma teria a sua contagem; aí o certo é Redis ou o banco.
 */
@Component
class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Attempts(int failures, Instant firstFailure) {
    }

    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    boolean isBlocked(String email) {
        Attempts current = attempts.get(key(email));
        return current != null && !isExpired(current) && current.failures() >= MAX_FAILURES;
    }

    /** compute() é atômico: duas tentativas simultâneas não se perdem na contagem. */
    void recordFailure(String email) {
        attempts.compute(key(email), (k, current) -> current == null || isExpired(current)
                ? new Attempts(1, clock.instant())
                : new Attempts(current.failures() + 1, current.firstFailure()));
    }

    void reset(String email) {
        attempts.remove(key(email));
    }

    /** Remove contagens vencidas para o mapa não crescer para sempre. */
    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        attempts.values().removeIf(this::isExpired);
    }

    private boolean isExpired(Attempts current) {
        return clock.instant().isAfter(current.firstFailure().plus(WINDOW));
    }

    private static String key(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
