package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Conta chamadas por chave (um IP, um usuário) numa janela fixa: a primeira chamada abre a janela,
 * e a contagem zera quando ela vence. Em memória, como os outros limites: serve com uma réplica só (D-114).
 */
final class FixedWindowCounter {

    private record Window(Instant start, int requests) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final Duration window;
    private final Clock clock;

    FixedWindowCounter(Duration window, Clock clock) {
        this.window = window;
        this.clock = clock;
    }

    /** Conta mais uma chamada da chave e devolve quantas houve na janela atual, contando esta. compute() é atômico. */
    int increment(String key) {
        return windows.compute(key, (k, current) -> current == null || isExpired(current)
                ? new Window(clock.instant(), 1)
                : new Window(current.start(), current.requests() + 1)).requests();
    }

    /** Remove janelas vencidas para o mapa não crescer para sempre. */
    void removeExpired() {
        windows.values().removeIf(this::isExpired);
    }

    private boolean isExpired(Window current) {
        return !clock.instant().isBefore(current.start().plus(window));
    }
}
