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

/**
 * Meses no formato "2027-01". paymentMonth só vale para renda anual.
 * type vazio = NET, para os apps de antes da D-170. Fora do NET, amount é o salário bruto mensal:
 * GROSS_SALARY só em renda mensal; 13º e férias só em anual. vacationDays e soldVacationDays só nas férias.
 */
public record IncomeRequest(
        @NotBlank @Size(max = 50) String name,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount,
        IncomeType type,
        @NotNull IncomeFrequency frequency,
        @Min(1) @Max(12) Integer paymentMonth,
        @NotNull YearMonth startMonth,
        YearMonth endMonth,
        @Min(5) @Max(30) Integer vacationDays,
        @Min(0) @Max(10) Integer soldVacationDays) {
}
