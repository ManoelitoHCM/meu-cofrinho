package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

class AttemptLimiterTest {

    private static final int MAX = 5;

    private final AttemptLimiter<String> limiter = new AttemptLimiter<>(MAX, Duration.ofMinutes(15), Clock.systemUTC());

    @Test
    void shouldLetOnlyTheMaximumThroughEvenAtTheSameTime() {
        long allowed = IntStream.range(0, 1_000).parallel().filter(i -> limiter.tryAcquire("ana")).count();

        assertThat(allowed).isEqualTo(MAX);
        assertThat(limiter.tryAcquire("bia")).isTrue();
    }

    @Test
    void shouldStartAgainAfterReset() {
        IntStream.range(0, MAX).forEach(i -> limiter.tryAcquire("ana"));
        assertThat(limiter.tryAcquire("ana")).isFalse();

        limiter.reset("ana");

        assertThat(limiter.tryAcquire("ana")).isTrue();
    }

    /** Tentativa que não era um erro (senha certa, falta o código do MFA) não gasta uma das 5. */
    @Test
    void shouldNotCountAReleasedAttempt() {
        for (int i = 0; i < MAX * 2; i++) {
            assertThat(limiter.tryAcquire("ana")).isTrue();
            limiter.release("ana");
        }
        limiter.release("ninguem");
    }
}
