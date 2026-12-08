package com.meucofrinho.auth;

/**
 * Quem entrega o link de redefinição de senha (D-206, D-208). No perfil dev, o log; fora dele, o e-mail por
 * SMTP quando há servidor configurado, ou ninguém, e a rota responde 503. A escolha fica no
 * PasswordResetMailerConfig.
 */
interface PasswordResetMailer {

    boolean enabled();

    void send(String email, String name, String link);
}
