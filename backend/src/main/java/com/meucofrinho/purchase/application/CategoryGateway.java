package com.meucofrinho.purchase.application;

import java.util.UUID;

/** Porta de saída para o módulo category. */
public interface CategoryGateway {

    boolean exists(UUID userId, UUID categoryId);
}
