package com.meucofrinho.purchase.application;

import java.util.UUID;

import com.meucofrinho.shared.BusinessRuleException;

/**
 * Filtros da listagem de compras. Todos são opcionais: null (ou false) não filtra.
 * withoutCategory lista só as compras sem categoria.
 */
public record PurchaseFilter(UUID cardId, UUID categoryId, boolean withoutCategory) {

    public PurchaseFilter {
        if (categoryId != null && withoutCategory) {
            throw new BusinessRuleException("Escolha uma categoria ou \"sem categoria\", não os dois.");
        }
    }
}
