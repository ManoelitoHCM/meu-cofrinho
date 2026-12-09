package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Duration;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.meucofrinho.shared.AttemptLimiter;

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

    private final AttemptLimiter<String> limiter;

    LoginAttemptLimiter(Clock clock) {
        this.limiter = new AttemptLimiter<>(MAX_FAILURES, WINDOW, clock);
    }

    /** Conta a tentativa antes de conferir a senha; false se o e-mail está bloqueado (AttemptLimiter). */
    boolean tryAcquire(String email) {
        return limiter.tryAcquire(key(email));
    }

    /** A tentativa não era um erro: não conta. */
    void release(String email) {
        limiter.release(key(email));
    }

    void reset(String email) {
        limiter.reset(key(email));
    }

    /** Remove contagens vencidas para o mapa não crescer para sempre. */
    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        limiter.removeExpired();
    }

    private static String key(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
