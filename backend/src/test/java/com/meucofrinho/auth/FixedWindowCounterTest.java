package com.meucofrinho.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

/** O contador dos limites por IP, por usuário e de renovações. */
class FixedWindowCounterTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-07T12:00:00Z"));
    /** Relógio que o teste adianta à mão. */
    private final Clock clock = new Clock() {
        @Override
        public Instant instant() {
            return now.get();
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    };
    private final FixedWindowCounter counter = new FixedWindowCounter(Duration.ofMinutes(1), clock);

    @Test
    void shouldCountEachKeySeparately() {
        assertThat(counter.increment("ana")).isEqualTo(1);
        assertThat(counter.increment("ana")).isEqualTo(2);
        assertThat(counter.increment("bia")).isEqualTo(1);
    }

    @Test
    void shouldStartAgainWhenTheWindowEnds() {
        counter.increment("ana");
        counter.increment("ana");

        now.set(now.get().plus(Duration.ofSeconds(59)));
        assertThat(counter.increment("ana")).isEqualTo(3);

        now.set(now.get().plus(Duration.ofSeconds(1)));
        assertThat(counter.increment("ana")).isEqualTo(1);
    }

    @Test
    void shouldCapEntriesInMemory() {
        var bounded = new FixedWindowCounter(Duration.ofMinutes(1), clock, 3);
        bounded.increment("ip-1");
        bounded.increment("ip-2");
        bounded.increment("ip-3");
        bounded.increment("ip-4");

        assertThat(bounded.size()).isLessThanOrEqualTo(3);
    }
}
