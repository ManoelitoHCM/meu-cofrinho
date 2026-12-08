package com.meucofrinho.auth;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Fora do perfil dev, enquanto não há serviço de e-mail configurado: a recuperação responde 503 (D-206). */
@Component
@Profile("!dev")
class DisabledPasswordResetMailer implements PasswordResetMailer {

    @Override
    public boolean enabled() {
        return false;
    }

    @Override
    public void send(String email, String name, String link) {
        throw new IllegalStateException("Envio de e-mail desligado");
    }
}
