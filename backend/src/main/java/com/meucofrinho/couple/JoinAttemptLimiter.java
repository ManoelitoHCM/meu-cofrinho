package com.meucofrinho.couple;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.meucofrinho.shared.AttemptLimiter;

/**
 * Bloqueia por 15 minutos quem erra o código de convite 5 vezes, como o LoginAttemptLimiter faz
 * com a senha. Sem isso, dava para testar códigos em sequência até acertar o de alguém.
 * Em memória: serve enquanto a API roda numa instância só (D-114).
 */
@Component
class JoinAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private final AttemptLimiter<UUID> limiter;

    JoinAttemptLimiter(Clock clock) {
        this.limiter = new AttemptLimiter<>(MAX_FAILURES, WINDOW, clock);
    }

    /** Conta a tentativa antes de conferir o código; false se a pessoa está bloqueada (AttemptLimiter). */
    boolean tryAcquire(UUID userId) {
        return limiter.tryAcquire(userId);
    }

    /** A tentativa não era um erro: não conta. */
    void release(UUID userId) {
        limiter.release(userId);
    }

    void reset(UUID userId) {
        limiter.reset(userId);
    }

    /** Remove contagens vencidas para o mapa não crescer para sempre. */
    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        limiter.removeExpired();
    }
}
