package com.meucofrinho.auth;

import java.util.Base64;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotBlank;

/**
 * Verificação em duas etapas (app.security.mfa).
 *
 * @param encryptionKey chave AES-256 (32 bytes em Base64) que cifra o segredo TOTP no banco.
 *                      Perdeu a chave, ninguém com MFA consegue gerar código válido: guarde-a fora do servidor.
 * @param issuer        nome que aparece no app autenticador ao lado do e-mail.
 */
@Validated
@ConfigurationProperties(prefix = "app.security.mfa")
public record MfaProperties(
        @NotBlank String encryptionKey,
        @NotBlank String issuer) {

    static final int KEY_BYTES = 32;

    public MfaProperties {
        if (encryptionKey != null && !encryptionKey.isBlank()
                && Base64.getDecoder().decode(encryptionKey).length != KEY_BYTES) {
            throw new IllegalArgumentException(
                    "app.security.mfa.encryption-key precisa ter 32 bytes em Base64 (openssl rand -base64 32).");
        }
    }
}
