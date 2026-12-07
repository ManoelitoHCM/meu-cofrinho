package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.util.List;

import com.meucofrinho.invoice.CommitmentQueries.MonthlyCommitment;
import com.meucofrinho.planning.PlanningResponse.PlanningMonth;
import com.meucofrinho.shared.MoneyUtils;

/**
 * Sobra de cada mês a partir de valores prontos. Lógica pura, sem Spring nem banco,
 * como o ProjectionCalculator: testada só com objetos em memória.
 */
final class PlanningCalculator {

    private PlanningCalculator() {
    }

    /** Um item por mês dos gastos comprometidos, na mesma ordem. goal null = sem meta. */
    static List<PlanningMonth> calculate(List<MonthlyCommitment> commitments, List<Income> incomes,
            SavingsGoal goal) {
        return commitments.stream()
                .map(commitment -> monthOf(commitment, incomes, goal))
                .toList();
    }

    private static PlanningMonth monthOf(MonthlyCommitment commitment, List<Income> incomes, SavingsGoal goal) {
        BigDecimal income = MoneyUtils.normalize(incomes.stream()
                .filter(item -> item.occursIn(commitment.month()))
                .map(Income::getNetAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        BigDecimal committed = MoneyUtils.normalize(commitment.total());
        BigDecimal savingsTarget = goal == null ? MoneyUtils.normalize(BigDecimal.ZERO) : goal.targetFor(income);
        BigDecimal leftover = income.subtract(committed);

        return new PlanningMonth(
                commitment.month().toString(),
                income,
                committed,
                savingsTarget,
                MoneyUtils.normalize(leftover),
                MoneyUtils.normalize(leftover.subtract(savingsTarget)));
    }
}
