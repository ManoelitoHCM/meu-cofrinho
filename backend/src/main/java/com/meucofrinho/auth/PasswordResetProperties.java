package com.meucofrinho.auth;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Recuperação de senha (app.password-reset, D-206). webUrl: o endereço do site, onde fica a tela que o
 * link do e-mail abre (/redefinir-senha). tokenTtl: quanto tempo o link vale. mailFrom: o remetente do
 * e-mail (MAIL_FROM em produção), obrigatório só quando há servidor SMTP configurado (D-208).
 */
@Validated
@ConfigurationProperties(prefix = "app.password-reset")
public record PasswordResetProperties(
        @NotBlank String webUrl,
        @NotNull Duration tokenTtl,
        String mailFrom) {
}
