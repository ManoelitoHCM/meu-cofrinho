package com.meucofrinho.couple;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Bloqueia por 15 minutos quem erra o código de convite 5 vezes, como o LoginAttemptLimiter faz
 * com a senha. Sem isso, dava para testar códigos em sequência até acertar o de alguém.
 * Em memória: serve enquanto a API roda numa instância só (D-114).
 */
@Component
class JoinAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Attempts(int failures, Instant firstFailure) {
    }

    private final Map<UUID, Attempts> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    JoinAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    boolean isBlocked(UUID userId) {
        Attempts current = attempts.get(userId);
        return current != null && !isExpired(current) && current.failures() >= MAX_FAILURES;
    }

    void recordFailure(UUID userId) {
        attempts.compute(userId, (key, current) -> current == null || isExpired(current)
                ? new Attempts(1, clock.instant())
                : new Attempts(current.failures() + 1, current.firstFailure()));
    }

    void reset(UUID userId) {
        attempts.remove(userId);
    }

    /** Remove contagens vencidas para o mapa não crescer para sempre. */
    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        attempts.values().removeIf(this::isExpired);
    }

    private boolean isExpired(Attempts current) {
        return clock.instant().isAfter(current.firstFailure().plus(WINDOW));
    }
}
