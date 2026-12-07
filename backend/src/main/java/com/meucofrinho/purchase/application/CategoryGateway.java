package com.meucofrinho.purchase.application;

import java.util.Map;
import java.util.UUID;

/** Porta de saída para o módulo category. */
public interface CategoryGateway {

    boolean exists(UUID userId, UUID categoryId);

    /** Nome de cada categoria do usuário, pelo id (cópia dos dados, D-183). */
    Map<UUID, String> namesById(UUID userId);
}
