package com.meucofrinho.auth;

import java.time.Clock;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.meucofrinho.shared.TooManyRequestsException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Limite de chamadas por usuário em todas as rotas com login (padrão: 300 por minuto) (D-177).
 * O app faz poucas chamadas por tela; o limite só pega script em loop, que encheria o banco ou
 * ocuparia a única réplica da API e deixaria o app lento para todo mundo.
 *
 * Roda depois do Spring Security: o usuário vem do access token já validado.
 */
@Component
class UserRateLimitInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(UserRateLimitInterceptor.class);

    private final FixedWindowCounter counter;
    private final UserRateLimitProperties properties;

    UserRateLimitInterceptor(UserRateLimitProperties properties, Clock clock) {
        this.properties = properties;
        this.counter = new FixedWindowCounter(properties.window(), clock);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken token)) {
            // Rota aberta (ex.: categorias sugeridas): o limite por IP do login e do cadastro já cobre.
            return true;
        }
        String userId = token.getName();
        int requests = counter.increment(userId);
        if (requests > properties.maxRequests()) {
            // Registra só a primeira chamada barrada de cada janela, para o log não encher.
            if (requests == properties.maxRequests() + 1) {
                log.warn("Limite de chamadas por usuário atingido: usuário {}", userId);
            }
            throw new TooManyRequestsException("Muitas chamadas em pouco tempo. Espere um minuto e tente de novo.");
        }
        return true;
    }

    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        counter.removeExpired();
    }
}
