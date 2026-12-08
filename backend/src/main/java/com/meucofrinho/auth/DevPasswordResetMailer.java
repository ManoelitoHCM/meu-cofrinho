package com.meucofrinho.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Em desenvolvimento, o link vai para o log em vez de um e-mail. Só existe no perfil dev
 * (PasswordResetMailerConfig), nunca em produção.
 */
class DevPasswordResetMailer implements PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(DevPasswordResetMailer.class);

    @Override
    public boolean enabled() {
        return true;
    }

    @Override
    public void send(String email, String name, String link) {
        log.info("Link para criar senha nova (só em desenvolvimento): {}", link);
    }
}
