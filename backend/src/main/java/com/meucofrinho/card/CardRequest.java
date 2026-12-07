package com.meucofrinho.card;

import java.math.BigDecimal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Usado tanto na criação (POST) quanto na edição (PUT): o PUT substitui o cartão inteiro. */
public record CardRequest(
        @NotBlank @Size(max = 50) String name,
        @NotNull CardBrand brand,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal creditLimit,
        @Positive @Digits(integer = 10, fraction = 2) BigDecimal monthlyBudget,
        @NotNull @Min(1) @Max(31) Integer dueDay,
        // A fatura fecha N dias corridos antes do vencimento: 7 no Nubank, 8 no Itaú, até 10 em outros.
        @NotNull @Min(1) @Max(BillingCycle.MAX_CLOSING_DAYS_BEFORE_DUE) Integer closingDaysBeforeDue) {
}
