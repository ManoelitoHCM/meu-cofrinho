package com.meucofrinho.auth;

import java.util.Set;

import com.meucofrinho.category.DefaultCategory;
import com.meucofrinho.shared.MaxUtf8Bytes;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Contratos de entrada e saída da API de autenticação. */
final class AuthDtos {

    private AuthDtos() {
    }

    /**
     * Senha de 8 a 72 caracteres e no máximo 72 bytes: o bcrypt recusa o que passa disso,
     * e letra acentuada ocupa 2 bytes. Sem o @MaxUtf8Bytes, "ç" repetido 40 vezes dava erro 500.
     * categories: as sugeridas que a pessoa marcou (GET /categories/defaults). Opcional.
     */
    record RegisterRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 72) @MaxUtf8Bytes(72) String password,
            Set<DefaultCategory> categories) {

        RegisterRequest {
            categories = categories == null ? Set.of() : Set.copyOf(categories);
        }
    }

    /**
     * code: só para contas com verificação em duas etapas. O primeiro login vai sem ele; se a API
     * responder que falta o código, o app pede e manda de novo, agora com o código.
     * Aceita o código de 6 dígitos do app autenticador ou um código de recuperação.
     */
    record LoginRequest(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(max = 72) @MaxUtf8Bytes(72) String password,
            @Size(max = 20) String code) {
    }

    /** O refresh token tem 43 caracteres (32 bytes em Base64): o teto barra corpo enorme antes do hash e do banco. */
    record RefreshRequest(@NotBlank @Size(max = 100) String refreshToken) {
    }

    /** expiresIn em segundos, como no padrão OAuth2. */
    record TokenResponse(String accessToken, String refreshToken, String tokenType, long expiresIn) {
    }
}
