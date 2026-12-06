package com.meucofrinho.auth;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.meucofrinho.shared.TooManyRequestsException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Conta as chamadas de login e cadastro por IP numa janela fixa (padrão: 20 a cada 15 minutos).
 * Completa o LoginAttemptLimiter, que conta por e-mail: este barra quem testa senhas em muitas
 * contas a partir do mesmo IP e quem cria contas em massa.
 *
 * É um interceptor do Spring MVC, e não um filtro, para a exceção chegar ao GlobalExceptionHandler
 * e virar o 429 no formato ProblemDetail de sempre.
 *
 * O IP vem de getRemoteAddr(). Atrás do proxy do Azure Container Apps, o Tomcat já troca esse valor pelo IP
 * real do cliente (server.forward-headers-strategy=native, no perfil prod). Em memória, como o
 * LoginAttemptLimiter: por isso a API roda com no máximo uma réplica.
 */
@Component
class AuthRateLimitInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(AuthRateLimitInterceptor.class);

    private record Window(Instant start, int requests) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final RateLimitProperties properties;
    private final Clock clock;

    AuthRateLimitInterceptor(RateLimitProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String ip = request.getRemoteAddr();
        Window window = windows.compute(ip, (key, current) -> current == null || isExpired(current)
                ? new Window(clock.instant(), 1)
                : new Window(current.start(), current.requests() + 1));

        if (window.requests() > properties.maxRequests()) {
            // Registra só a primeira chamada barrada de cada janela, para o log não encher num ataque.
            if (window.requests() == properties.maxRequests() + 1) {
                log.warn("Limite de chamadas de login/cadastro atingido pelo IP {}", ip);
            }
            throw new TooManyRequestsException("Muitas tentativas a partir desta rede. Tente novamente em alguns minutos.");
        }
        return true;
    }

    /** Remove janelas vencidas para o mapa não crescer para sempre. */
    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        windows.values().removeIf(this::isExpired);
    }

    private boolean isExpired(Window window) {
        return !clock.instant().isBefore(window.start().plus(properties.window()));
    }
}
