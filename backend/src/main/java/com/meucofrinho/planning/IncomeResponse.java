package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

record IncomeResponse(
        UUID id,
        String name,
        BigDecimal amount,
        IncomeFrequency frequency,
        @Schema(nullable = true) Integer paymentMonth,
        String startMonth,
        @Schema(nullable = true) String endMonth) {

    static IncomeResponse from(Income income) {
        return new IncomeResponse(
                income.getId(),
                income.getName(),
                income.getAmount(),
                income.getFrequency(),
                income.getPaymentMonth(),
                income.getStartMonth().toString(),
                income.getEndMonth() == null ? null : income.getEndMonth().toString());
    }
}
