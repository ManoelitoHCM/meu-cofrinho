package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Conta chamadas por chave (um IP, um usuário) numa janela fixa: a primeira chamada abre a janela,
 * e a contagem zera quando ela vence. Em memória, com teto de entradas para evitar crescimento sem
 * limite sob ataques distribuídos; serve com uma réplica só (D-114).
 */
final class FixedWindowCounter {

    static final int DEFAULT_MAX_ENTRIES = 10_000;

    private record Window(Instant start, int requests) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final Duration window;
    private final Clock clock;
    private final int maxEntries;

    FixedWindowCounter(Duration window, Clock clock) {
        this(window, clock, DEFAULT_MAX_ENTRIES);
    }

    FixedWindowCounter(Duration window, Clock clock, int maxEntries) {
        this.window = window;
        this.clock = clock;
        this.maxEntries = maxEntries;
    }

    /** Conta mais uma chamada da chave e devolve quantas houve na janela atual, contando esta. compute() é atômico. */
    int increment(String key) {
        evictIfNeeded(key);
        return windows.compute(key, (k, current) -> current == null || isExpired(current)
                ? new Window(clock.instant(), 1)
                : new Window(current.start(), current.requests() + 1)).requests();
    }

    /** Remove janelas vencidas para o mapa não crescer para sempre. */
    void removeExpired() {
        windows.values().removeIf(this::isExpired);
    }

    int size() {
        return windows.size();
    }

    private void evictIfNeeded(String key) {
        if (windows.containsKey(key) || windows.size() < maxEntries) {
            return;
        }
        removeExpired();
        while (windows.size() >= maxEntries) {
            String oldest = windows.entrySet().stream()
                    .min(Comparator.comparing(entry -> entry.getValue().start()))
                    .map(Map.Entry::getKey)
                    .orElse(null);
            if (oldest == null) {
                break;
            }
            windows.remove(oldest);
        }
    }

    private boolean isExpired(Window current) {
        return !clock.instant().isBefore(current.start().plus(window));
    }
}
