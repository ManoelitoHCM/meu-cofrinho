package com.meucofrinho.auth;

/** O envio de e-mail não está ligado neste ambiente (D-206). Vira 503 no PasswordResetController. */
class PasswordResetUnavailableException extends RuntimeException {

    PasswordResetUnavailableException() {
        super("A recuperação de senha por e-mail ainda não está disponível. Escreva para o e-mail de contato da "
                + "política de privacidade, a partir do e-mail da sua conta.");
    }
}
