package com.meucofrinho.fixedexpense;

import java.math.BigDecimal;
import java.util.UUID;

public record FixedExpenseResponse(
        UUID id,
        String name,
        BigDecimal amount,
        int dueDay,
        Frequency frequency,
        Integer dueMonth,
        String startMonth,
        String endMonth,
        UUID cardId,
        UUID categoryId) {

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
