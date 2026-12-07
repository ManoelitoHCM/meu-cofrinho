package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.meucofrinho.shared.TooManyRequestsException;

/**
 * Limita as renovações de sessão por usuário: no máximo 20 a cada 15 minutos (D-177).
 * Cada aparelho renova uma vez a cada 15 minutos, quando o access token vence. Sem limite, um script
 * renovaria em loop, e cada renovação grava um refresh token novo no banco.
 */
@Component
class RefreshRateLimiter {

    static final int MAX_REFRESHES = 20;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private static final Logger log = LoggerFactory.getLogger(RefreshRateLimiter.class);

    private final FixedWindowCounter counter;

    RefreshRateLimiter(Clock clock) {
        this.counter = new FixedWindowCounter(WINDOW, clock);
    }

    void check(UUID userId) {
        int refreshes = counter.increment(userId.toString());
        if (refreshes > MAX_REFRESHES) {
            if (refreshes == MAX_REFRESHES + 1) {
                log.warn("Limite de renovações de sessão atingido: usuário {}", userId);
            }
            throw new TooManyRequestsException("Muitas renovações de sessão. Tente novamente em alguns minutos.");
        }
    }

    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        counter.removeExpired();
    }
}
