package com.meucofrinho.auth;

/**
 * Fora do perfil dev e sem servidor SMTP configurado (PasswordResetMailerConfig): a recuperação responde 503
 * (D-206, D-208).
 */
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
