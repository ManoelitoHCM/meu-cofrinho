package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import com.meucofrinho.invoice.CommitmentQueries.MonthlyCommitment;
import com.meucofrinho.planning.PlanningResponse.PlanningMonth;
import com.meucofrinho.shared.MoneyUtils;
import com.meucofrinho.travel.TravelQueries.MonthlySaving;

/**
 * Sobra de cada mês a partir de valores prontos. Lógica pura, sem Spring nem banco,
 * como o ProjectionCalculator: testada só com objetos em memória.
 */
final class PlanningCalculator {

    private PlanningCalculator() {
    }

    /**
     * Um item por mês dos gastos comprometidos, na mesma ordem. goal null = sem meta.
     * travel: as parcelas das metas de viagem em andamento (D-189).
     * openingBalance: o saldo da conta no começo do primeiro mês (D-233); null = a pessoa não informou.
     */
    static List<PlanningMonth> calculate(List<MonthlyCommitment> commitments, List<Income> incomes,
            SavingsGoal goal, List<MonthlySaving> travel, BigDecimal openingBalance) {
        List<PlanningMonth> months = new ArrayList<>();
        BigDecimal balance = openingBalance;
        for (MonthlyCommitment commitment : commitments) {
            PlanningMonth month = monthOf(commitment, incomes, goal, travel, balance);
            balance = month.estimatedBalance();
            months.add(month);
        }
        return months;
    }

    /** A renda líquida do mês: a soma das rendas que caem nele. */
    static BigDecimal incomeIn(List<Income> incomes, YearMonth month) {
        return MoneyUtils.normalize(incomes.stream()
                .filter(item -> item.occursIn(month))
                .map(Income::getNetAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    private static PlanningMonth monthOf(MonthlyCommitment commitment, List<Income> incomes, SavingsGoal goal,
            List<MonthlySaving> travel, BigDecimal balanceBefore) {
        BigDecimal income = incomeIn(incomes, commitment.month());
        BigDecimal committed = MoneyUtils.normalize(commitment.total());
        BigDecimal savingsTarget = goal == null ? MoneyUtils.normalize(BigDecimal.ZERO) : goal.targetFor(income);

        // A parcela de cada meta entra até o mês antes da viagem. Ela sai da meta de guardar; o resto
        // da meta é a poupança. Se as viagens passarem da meta, a diferença sai do livre para gastar.
        BigDecimal travelSavings = MoneyUtils.normalize(travel.stream()
                .filter(saving -> !commitment.month().isAfter(saving.lastMonth()))
                .map(MonthlySaving::monthlyAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        BigDecimal generalSavings = MoneyUtils.normalize(savingsTarget.subtract(travelSavings).max(BigDecimal.ZERO));
        BigDecimal leftover = income.subtract(committed);
        BigDecimal freeToSpend = MoneyUtils.normalize(leftover.subtract(travelSavings).subtract(generalSavings));

        return new PlanningMonth(
                commitment.month().toString(),
                income,
                committed,
                savingsTarget,
                travelSavings,
                generalSavings,
                MoneyUtils.normalize(leftover),
                freeToSpend,
                balanceBefore == null ? null : MoneyUtils.normalize(balanceBefore.add(freeToSpend)));
    }
}
