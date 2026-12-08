package com.meucofrinho.auth;

import com.meucofrinho.shared.MaxUtf8Bytes;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Pedidos da recuperação de senha (D-206). A senha nova segue as regras do cadastro. */
final class PasswordResetDtos {

    private PasswordResetDtos() {
    }

    record PasswordResetRequest(@NotBlank @Email @Size(max = 255) String email) {
    }

    record PasswordResetConfirmRequest(
            @NotBlank @Size(max = 100) String token,
            @NotBlank @Size(min = 8, max = 72) @MaxUtf8Bytes(72) String newPassword) {
    }
}
