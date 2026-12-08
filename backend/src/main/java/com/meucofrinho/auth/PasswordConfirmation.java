package com.meucofrinho.auth;

import java.time.Clock;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.meucofrinho.shared.AttemptLimiter;
import com.meucofrinho.shared.ForbiddenException;
import com.meucofrinho.shared.TooManyRequestsException;
import com.meucofrinho.user.UserService;

/**
 * Pede a senha de novo antes de ações que não têm volta (excluir a conta, desligar o MFA).
 * Quem pegou o celular desbloqueado, ou roubou um access token, não consegue fazê-las.
 *
 * Usa limite próprio por userId (5 erros em 15 minutos): protege contra adivinhação sem deixar
 * que tentativas erradas no login público bloqueiem o usuário logado de gerenciar sua conta.
 */
@Component
class PasswordConfirmation {

    private static final Logger log = LoggerFactory.getLogger(PasswordConfirmation.class);

    private final UserService userService;
    private final AttemptLimiter<UUID> limiter;

    PasswordConfirmation(UserService userService, Clock clock) {
        this.userService = userService;
        this.limiter = new AttemptLimiter<>(LoginAttemptLimiter.MAX_FAILURES, LoginAttemptLimiter.WINDOW, clock);
    }

    void confirm(UUID userId, String password) {
        if (limiter.isBlocked(userId)) {
            throw new TooManyRequestsException("Muitas tentativas. Tente novamente em alguns minutos.");
        }
        if (!userService.checkPassword(userId, password)) {
            limiter.recordFailure(userId);
            log.warn("Senha incorreta ao confirmar ação sensível do usuário {}", userId);
            throw new ForbiddenException("Senha incorreta.");
        }
        limiter.reset(userId);
    }

    @Scheduled(fixedRate = 15, timeUnit = TimeUnit.MINUTES)
    void removeExpired() {
        limiter.removeExpired();
    }
}
