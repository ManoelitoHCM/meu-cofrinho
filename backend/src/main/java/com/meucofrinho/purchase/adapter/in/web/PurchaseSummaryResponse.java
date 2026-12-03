package com.meucofrinho.purchase.adapter.in.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import com.meucofrinho.purchase.domain.Purchase;
import io.swagger.v3.oas.annotations.media.Schema;

/** Item da listagem: sem a lista de parcelas, só o que a tela de lista mostra. */
record PurchaseSummaryResponse(
        UUID id,
        UUID cardId,
        @Schema(nullable = true) UUID categoryId,
        String description,
        BigDecimal totalAmount,
        int installmentCount,
        BigDecimal installmentAmount,
        LocalDate purchaseDate,
        String firstStatementMonth) {

    static PurchaseSummaryResponse from(Purchase purchase) {
        var first = purchase.getInstallments().getFirst();
        return new PurchaseSummaryResponse(
                purchase.getId(),
                purchase.getCardId(),
                purchase.getCategoryId(),
                purchase.getDescription(),
                purchase.getTotalAmount(),
                purchase.getInstallmentCount(),
                first.amount(),
                purchase.getPurchaseDate(),
                first.statementMonth().toString());
    }
}
