package com.meucofrinho.auth;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.user.UserService;

/**
 * Exclusão da conta pela própria pessoa (direito previsto na LGPD e exigência da Play Store).
 * Fica no módulo auth porque pede a senha de novo, com o mesmo limite de tentativas do login.
 */
@Service
class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final PasswordConfirmation passwordConfirmation;
    private final UserService userService;

    AccountService(PasswordConfirmation passwordConfirmation, UserService userService) {
        this.passwordConfirmation = passwordConfirmation;
        this.userService = userService;
    }

    /**
     * Apaga a pessoa e tudo o que é dela: cartões, compras, contas fixas, categorias, sessões e MFA
     * (ON DELETE CASCADE nas tabelas). Não tem volta; os backups diários expiram em 14 dias.
     */
    @Transactional
    void delete(UUID userId, String password) {
        passwordConfirmation.confirm(userId, password);
        userService.delete(userId);
        log.info("Conta {} excluída a pedido do titular", userId);
    }
}
