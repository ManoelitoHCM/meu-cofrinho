package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** amount é o valor informado (líquido ou salário bruto); netAmount, o que entra. A conta: GET /incomes/estimate. */
record IncomeResponse(
        UUID id,
        String name,
        BigDecimal amount,
        IncomeType type,
        BigDecimal netAmount,
        @Schema(nullable = true) Integer vacationDays,
        @Schema(nullable = true) Integer soldVacationDays,
        IncomeFrequency frequency,
        @Schema(nullable = true) Integer paymentMonth,
        String startMonth,
        @Schema(nullable = true) String endMonth) {

    static IncomeResponse from(Income income) {
        return new IncomeResponse(
                income.getId(),
                income.getName(),
                income.getAmount(),
                income.getType(),
                income.getNetAmount(),
                income.getVacationDays(),
                income.getSoldVacationDays(),
                income.getFrequency(),
                income.getPaymentMonth(),
                income.getStartMonth().toString(),
                income.getEndMonth() == null ? null : income.getEndMonth().toString());
    }
}
