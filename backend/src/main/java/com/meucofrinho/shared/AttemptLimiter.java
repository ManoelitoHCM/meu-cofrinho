package com.meucofrinho.shared;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bloqueia uma chave por uma janela após excesso de falhas, com limite máximo de entradas em
 * memória para que um ataque distribuído com chaves aleatórias não esgote a heap.
 */
public final class AttemptLimiter<K> {

    public static final int DEFAULT_MAX_ENTRIES = 10_000;

    private record Attempts(int failures, Instant firstFailure) {
    }

    private final Map<K, Attempts> attempts = new ConcurrentHashMap<>();
    private final int maxFailures;
    private final Duration window;
    private final Clock clock;
    private final int maxEntries;

    public AttemptLimiter(int maxFailures, Duration window, Clock clock) {
        this(maxFailures, window, clock, DEFAULT_MAX_ENTRIES);
    }

    public AttemptLimiter(int maxFailures, Duration window, Clock clock, int maxEntries) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
        this.maxEntries = maxEntries;
    }

    public boolean isBlocked(K key) {
        Attempts current = attempts.get(key);
        return current != null && !isExpired(current) && current.failures() >= maxFailures;
    }

    /** compute() é atômico: duas tentativas simultâneas não se perdem na contagem. */
    public void recordFailure(K key) {
        evictIfNeeded(key);
        attempts.compute(key, (k, current) -> current == null || isExpired(current)
                ? new Attempts(1, clock.instant())
                : new Attempts(current.failures() + 1, current.firstFailure()));
    }

    public void reset(K key) {
        attempts.remove(key);
    }

    /** Remove contagens vencidas para o mapa não crescer para sempre. */
    public void removeExpired() {
        attempts.values().removeIf(this::isExpired);
    }

    private void evictIfNeeded(K key) {
        if (attempts.containsKey(key) || attempts.size() < maxEntries) {
            return;
        }
        removeExpired();
        while (attempts.size() >= maxEntries) {
            K oldest = attempts.entrySet().stream()
                    .min(Comparator.comparing(entry -> entry.getValue().firstFailure()))
                    .map(Map.Entry::getKey)
                    .orElse(null);
            if (oldest == null) {
                break;
            }
            attempts.remove(oldest);
        }
    }

    private boolean isExpired(Attempts current) {
        return clock.instant().isAfter(current.firstFailure().plus(window));
    }
}
