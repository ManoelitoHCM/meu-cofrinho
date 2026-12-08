package com.meucofrinho.auth;

import java.time.Clock;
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
 * Conta as chamadas abertas de /auth por IP numa janela fixa, em dois contadores:
 * - credenciais (login, cadastro, recuperação de senha): 20 a cada 15 minutos. Completa o LoginAttemptLimiter,
 *   que conta por e-mail: este barra quem testa senhas em muitas contas do mesmo IP e quem cria contas em massa.
 * - sessão (renovação e saída): 300 a cada 15 minutos. Barra o flood de tokens inválidos contra o banco sem
 *   travar quem divide o IP (CGNAT da rede do celular), e não gasta a cota do login (D-222).
 *
 * É um interceptor do Spring MVC, e não um filtro, para a exceção chegar ao GlobalExceptionHandler
 * e virar o 429 no formato ProblemDetail de sempre.
 *
 * O IP vem de getRemoteAddr(). Atrás do proxy do Azure Container Apps, o Tomcat já troca esse valor pelo IP
 * real do cliente (server.request.header.forwarded.strategy=web-server, no perfil prod). Em memória, como o
 * LoginAttemptLimiter: por isso a API roda com no máximo uma réplica.
 */
@Component
class AuthRateLimitInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(AuthRateLimitInterceptor.class);

    private final FixedWindowCounter credentialCounter;
    private final FixedWindowCounter sessionCounter;
    private final RateLimitProperties properties;

    AuthRateLimitInterceptor(RateLimitProperties properties, Clock clock) {
        this.properties = properties;
        this.credentialCounter = new FixedWindowCounter(properties.window(), clock);
        this.sessionCounter = new FixedWindowCounter(properties.window(), clock);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String ip = request.getRemoteAddr();
        String uri = request.getRequestURI();
        boolean sessionRoute = "/api/v1/auth/refresh".equals(uri) || "/api/v1/auth/logout".equals(uri);
        FixedWindowCounter counter = sessionRoute ? sessionCounter : credentialCounter;
        int maxRequests = sessionRoute ? properties.sessionMaxRequests() : properties.maxRequests();
        int requests = counter.increment(ip);

        if (requests > maxRequests) {
            // Registra só a primeira chamada barrada de cada janela, para o log não encher num ataque.
            if (requests == maxRequests + 1) {
                log.warn("Limite de chamadas em {} atingido pelo IP {}", sessionRoute ? "sessão" : "login/cadastro", ip);
            }
            throw new TooManyRequestsException("Muitas tentativas a partir desta rede. Tente novamente em alguns minutos.");
        }
        return true;
    }

    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        credentialCounter.removeExpired();
        sessionCounter.removeExpired();
    }
}
