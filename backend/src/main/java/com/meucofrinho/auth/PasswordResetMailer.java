package com.meucofrinho.auth;

/**
 * Quem entrega o link de redefinição de senha (D-206). Enquanto não há um serviço de e-mail, só o
 * perfil dev entrega (no log); fora dele, o envio está desligado e a rota responde 503.
 * Para ligar: uma implementação com o Spring Mail (spring-boot-starter-mail) no lugar da desligada.
 */
interface PasswordResetMailer {

    boolean enabled();

    void send(String email, String name, String link);
}
