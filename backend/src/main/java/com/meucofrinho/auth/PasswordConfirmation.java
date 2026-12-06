package com.meucofrinho.auth;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.meucofrinho.shared.ForbiddenException;
import com.meucofrinho.shared.TooManyRequestsException;
import com.meucofrinho.user.UserService;

/**
 * Pede a senha de novo antes de ações que não têm volta (excluir a conta, desligar o MFA).
 * Quem pegou o celular desbloqueado, ou roubou um access token, não consegue fazê-las.
 *
 * Usa o mesmo limite do login (5 erros em 15 minutos por e-mail): sem ele, essas rotas virariam
 * uma porta dos fundos para adivinhar a senha.
 */
@Component
class PasswordConfirmation {

    private static final Logger log = LoggerFactory.getLogger(PasswordConfirmation.class);

    private final UserService userService;
    private final LoginAttemptLimiter loginAttemptLimiter;

    PasswordConfirmation(UserService userService, LoginAttemptLimiter loginAttemptLimiter) {
        this.userService = userService;
        this.loginAttemptLimiter = loginAttemptLimiter;
    }

    void confirm(UUID userId, String password) {
        String email = userService.getById(userId).getEmail();
        if (loginAttemptLimiter.isBlocked(email)) {
            throw new TooManyRequestsException("Muitas tentativas. Tente novamente em alguns minutos.");
        }
        if (!userService.checkPassword(userId, password)) {
            loginAttemptLimiter.recordFailure(email);
            log.warn("Senha incorreta ao confirmar ação sensível do usuário {}", userId);
            throw new ForbiddenException("Senha incorreta.");
        }
        loginAttemptLimiter.reset(email);
    }
}
