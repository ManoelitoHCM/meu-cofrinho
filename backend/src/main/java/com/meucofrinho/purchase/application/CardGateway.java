package com.meucofrinho.purchase.application;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import com.meucofrinho.card.BillingCycle;

/** Porta de saída para o módulo card: só o que a compra precisa saber de um cartão. */
public interface CardGateway {

    /** Vazio se o cartão não existe ou é de outro usuário. */
    Optional<BillingCycle> findBillingCycle(UUID userId, UUID cardId);

    /** Nome de cada cartão do usuário, pelo id (cópia dos dados, D-183). */
    Map<UUID, String> namesById(UUID userId);
}
