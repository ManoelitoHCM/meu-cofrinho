package com.meucofrinho.fixedexpense;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.UUID;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * Meses no formato "2027-01". cardId vazio = paga fora do cartão.
 * dueMonth só vale para contas anuais.
 */
public record FixedExpenseRequest(
        @NotBlank @Size(max = 50) String name,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @NotNull @Min(1) @Max(31) Integer dueDay,
        @NotNull Frequency frequency,
        @Min(1) @Max(12) Integer dueMonth,
        @NotNull YearMonth startMonth,
        YearMonth endMonth,
        UUID cardId,
        UUID categoryId) {
}
