package com.meucofrinho.user;

import java.util.UUID;

/** O que a API expõe de um usuário. Nunca devolva a entidade direto: ela tem o hash da senha. */
public record UserResponse(UUID id, String name, String email) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail());
    }
}
