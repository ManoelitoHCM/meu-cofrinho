package com.meucofrinho.auth;

import java.time.Duration;
import java.util.Base64;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Lê o bloco app.security.jwt do application.yml para um objeto tipado.
 * @Validated faz a aplicação nem subir se faltar a chave, em vez de falhar no primeiro login.
 *
 * refreshTokenTtl é a duração máxima da sessão: a renovação troca o token, mas não estica o prazo.
 */
@Validated
@ConfigurationProperties(prefix = "app.security.jwt")
public record JwtProperties(
        @NotBlank String secret,
        @NotBlank String issuer,
        @NotNull Duration accessTokenTtl,
        @NotNull Duration refreshTokenTtl) {

    /** HS256 pede chave de pelo menos 256 bits. Chave curta derruba a subida, não fica para o primeiro login. */
    static final int MIN_SECRET_BYTES = 32;

    public JwtProperties {
        if (secret != null && !secret.isBlank() && Base64.getDecoder().decode(secret).length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "app.security.jwt.secret precisa ter pelo menos 32 bytes em Base64 (openssl rand -base64 32).");
        }
    }
}
