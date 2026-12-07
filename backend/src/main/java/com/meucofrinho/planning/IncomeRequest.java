package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.YearMonth;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Meses no formato "2027-01". paymentMonth só vale para renda anual. */
public record IncomeRequest(
        @NotBlank @Size(max = 50) String name,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @NotNull IncomeFrequency frequency,
        @Min(1) @Max(12) Integer paymentMonth,
        @NotNull YearMonth startMonth,
        YearMonth endMonth) {
}
