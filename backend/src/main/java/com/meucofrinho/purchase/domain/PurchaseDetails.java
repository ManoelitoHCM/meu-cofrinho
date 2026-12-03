package com.meucofrinho.purchase.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Dados que o usuário informa ao criar ou editar uma compra. categoryId é opcional. */
public record PurchaseDetails(
        UUID cardId,
        UUID categoryId,
        String description,
        BigDecimal totalAmount,
        int installmentCount,
        LocalDate purchaseDate) {
}
