package com.meucofrinho.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Em desenvolvimento, o link vai para o log em vez de um e-mail. Nunca sobe em produção (perfil dev). */
@Component
@Profile("dev")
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
