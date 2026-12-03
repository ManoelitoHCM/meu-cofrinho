package com.meucofrinho.fixedexpense;

import java.math.BigDecimal;
import java.util.UUID;
import io.swagger.v3.oas.annotations.media.Schema;

public record FixedExpenseResponse(
        UUID id,
        String name,
        BigDecimal amount,
        int dueDay,
        Frequency frequency,
        @Schema(nullable = true) Integer dueMonth,
        String startMonth,
        @Schema(nullable = true) String endMonth,
        @Schema(nullable = true) UUID cardId,
        @Schema(nullable = true) UUID categoryId) {

    static FixedExpenseResponse from(FixedExpense expense) {
        return new FixedExpenseResponse(
                expense.getId(),
                expense.getName(),
                expense.getAmount(),
                expense.getDueDay(),
                expense.getFrequency(),
                expense.getDueMonth(),
                expense.getStartMonth().toString(),
                expense.getEndMonth() == null ? null : expense.getEndMonth().toString(),
                expense.getCardId(),
                expense.getCategoryId());
    }
}
