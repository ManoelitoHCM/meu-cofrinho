package com.meucofrinho.auth;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.user.UserResponse;
import com.meucofrinho.user.UserService;

/**
 * Conta da pessoa logada: nome, e-mail, senha (D-179) e exclusão (direito previsto na LGPD e exigência
 * da Play Store). Fica no módulo auth porque e-mail, senha e exclusão pedem a senha de novo, com o
 * mesmo limite de tentativas do login.
 */
@Service
class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final PasswordConfirmation passwordConfirmation;
    private final UserService userService;
    private final Sessions sessions;

    AccountService(PasswordConfirmation passwordConfirmation, UserService userService, Sessions sessions) {
        this.passwordConfirmation = passwordConfirmation;
        this.userService = userService;
        this.sessions = sessions;
    }

    /** O nome só aparece para a própria pessoa e para o parceiro do casal: não pede a senha. */
    @Transactional
    UserResponse changeName(UUID userId, String name) {
        return UserResponse.from(userService.changeName(userId, name));
    }

    /** O e-mail é o login: trocar pede a senha e encerra as outras sessões, para quem pegou a sessão não tomar a conta. */
    @Transactional
    UserResponse changeEmail(UUID userId, String email, String password, String currentSessionId) {
        passwordConfirmation.confirm(userId, password);
        UserResponse user = UserResponse.from(userService.changeEmail(userId, email));
        sessions.endOthers(userId, currentSessionId);
        log.info("Usuário {}: e-mail de login alterado", userId);
        return user;
    }

    /**
     * Troca a senha e encerra as sessões dos outros aparelhos, como a mudança do MFA (D-174):
     * quem troca a senha por desconfiar de vazamento espera que os outros saiam.
     */
    @Transactional
    void changePassword(UUID userId, String currentPassword, String newPassword, String currentSessionId) {
        passwordConfirmation.confirm(userId, currentPassword);
        if (currentPassword.equals(newPassword)) {
            throw new BusinessRuleException("A senha nova precisa ser diferente da atual.");
        }
        userService.changePassword(userId, newPassword);
        sessions.endOthers(userId, currentSessionId);
        log.info("Usuário {}: senha alterada", userId);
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
