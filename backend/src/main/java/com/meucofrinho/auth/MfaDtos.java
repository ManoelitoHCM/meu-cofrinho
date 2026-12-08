package com.meucofrinho.auth;

import java.util.List;

import com.meucofrinho.shared.MaxUtf8Bytes;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Contratos da API da conta: verificação em duas etapas e confirmação por senha. */
final class MfaDtos {

    private MfaDtos() {
    }

    /** recoveryCodesLeft: códigos de recuperação ainda não usados (0 com o MFA desligado). */
    record MfaStatusResponse(boolean enabled, int recoveryCodesLeft) {
    }

    /**
     * secret: o segredo em Base32, para digitar no app autenticador.
     * otpauthUri: o mesmo segredo no formato que o QR code e os apps entendem (otpauth://totp/...).
     */
    record MfaSetupResponse(String secret, String otpauthUri) {
    }

    record MfaEnableRequest(
            @NotBlank @Pattern(regexp = "\\d{6}", message = "deve ter 6 dígitos") String code) {
    }

    /** Mostrados uma única vez: o servidor só guarda o hash. */
    record MfaEnableResponse(List<String> recoveryCodes) {
    }

    /** Senha atual, pedida de novo antes de ações que não têm volta. */
    record PasswordConfirmationRequest(@NotBlank @Size(max = 72) @MaxUtf8Bytes(72) String password) {
    }
}
