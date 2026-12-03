package com.meucofrinho.purchase.adapter.in.web;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import com.meucofrinho.purchase.domain.Purchase;
import com.meucofrinho.purchase.domain.PurchaseDetails;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** totalAmount é o valor total da compra; as parcelas são calculadas pelo backend. */
record PurchaseRequest(
        @NotNull UUID cardId,
        UUID categoryId,
        @NotBlank @Size(max = 100) String description,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal totalAmount,
        @NotNull @Min(1) @Max(Purchase.MAX_INSTALLMENTS) Integer installmentCount,
        @NotNull LocalDate purchaseDate) {

    PurchaseDetails toDetails() {
        return new PurchaseDetails(cardId, categoryId, description, totalAmount, installmentCount, purchaseDate);
    }
}
