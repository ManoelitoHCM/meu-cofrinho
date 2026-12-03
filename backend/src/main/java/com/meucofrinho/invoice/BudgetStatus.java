package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.math.RoundingMode;

import com.meucofrinho.shared.MoneyUtils;

/**
 * Situação de um valor gasto contra o teto: quanto já foi usado, quanto sobra e se estourou.
 * usagePercent tem 1 casa decimal (ex.: 87.5).
 */
public record BudgetStatus(BigDecimal budget, BigDecimal remaining, BigDecimal usagePercent, boolean overBudget) {

    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

    /** Sem teto definido, não há situação a calcular: devolve null. */
    public static BudgetStatus of(BigDecimal spent, BigDecimal budget) {
        if (budget == null) {
            return null;
        }
        BigDecimal remaining = MoneyUtils.normalize(budget.subtract(spent));
        BigDecimal usage = spent.multiply(ONE_HUNDRED).divide(budget, 1, RoundingMode.HALF_UP);
        return new BudgetStatus(budget, remaining, usage, spent.compareTo(budget) > 0);
    }
}
