package com.meucofrinho.purchase.adapter.in.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import com.meucofrinho.purchase.domain.Installment;
import com.meucofrinho.purchase.domain.Purchase;
import io.swagger.v3.oas.annotations.media.Schema;

/** Detalhe da compra, com todas as parcelas. statementMonth sai como "2027-03". */
record PurchaseResponse(
        UUID id,
        UUID cardId,
        @Schema(nullable = true) UUID categoryId,
        String description,
        BigDecimal totalAmount,
        int installmentCount,
        LocalDate purchaseDate,
        List<InstallmentResponse> installments) {

    record InstallmentResponse(int number, BigDecimal amount, String statementMonth) {

        static InstallmentResponse from(Installment installment) {
            return new InstallmentResponse(installment.number(), installment.amount(),
                    installment.statementMonth().toString());
        }
    }

    static PurchaseResponse from(Purchase purchase) {
        return new PurchaseResponse(
                purchase.getId(),
                purchase.getCardId(),
                purchase.getCategoryId(),
                purchase.getDescription(),
                purchase.getTotalAmount(),
                purchase.getInstallmentCount(),
                purchase.getPurchaseDate(),
                purchase.getInstallments().stream().map(InstallmentResponse::from).toList());
    }
}
