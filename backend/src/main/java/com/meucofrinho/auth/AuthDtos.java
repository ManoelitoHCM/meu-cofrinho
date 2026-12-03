package com.meucofrinho.auth;

import java.util.Set;

import com.meucofrinho.category.DefaultCategory;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Contratos de entrada e saída da API de autenticação. */
final class AuthDtos {

    private AuthDtos() {
    }

    /**
     * Senha até 72 caracteres: o bcrypt ignora o que passa disso.
     * categories: as sugeridas que a pessoa marcou (GET /categories/defaults). Opcional.
     */
    record RegisterRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            Set<DefaultCategory> categories) {

        RegisterRequest {
            categories = categories == null ? Set.of() : Set.copyOf(categories);
        }
    }

    record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password) {
    }

    record RefreshRequest(@NotBlank String refreshToken) {
    }

    /** expiresIn em segundos, como no padrão OAuth2. */
    record TokenResponse(String accessToken, String refreshToken, String tokenType, long expiresIn) {
    }
}
