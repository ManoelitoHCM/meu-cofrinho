package com.meucofrinho.auth;

import com.meucofrinho.shared.MaxUtf8Bytes;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Contratos de entrada das mudanças na conta (D-179). As regras são as mesmas do cadastro. */
final class AccountDtos {

    private AccountDtos() {
    }

    record ChangeNameRequest(@NotBlank @Size(max = 100) String name) {
    }

    /** password: a senha atual, conferida antes da troca. */
    record ChangeEmailRequest(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 72) @MaxUtf8Bytes(72) String password) {
    }

    record ChangePasswordRequest(
            @NotBlank @Size(max = 72) @MaxUtf8Bytes(72) String currentPassword,
            @NotBlank @Size(min = 8, max = 72) @MaxUtf8Bytes(72) String newPassword) {
    }
}
