package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

import com.meucofrinho.shared.MoneyUtils;

/**
 * Quanto falta e quanto guardar por mês para chegar à meta (D-165). Classe pura, sem Spring
 * nem banco, como o PlanningCalculator: os testes cobrem cada caso sem subir a aplicação.
 */
final class TravelGoalCalculator {

    record Progress(
            BigDecimal saved,
            BigDecimal remaining,
            BigDecimal savedThisMonth,
            BigDecimal monthlyAmount,
            int monthsLeft,
            TravelGoalStatus status) {
    }

    private static final BigDecimal ZERO = MoneyUtils.normalize(BigDecimal.ZERO);

    private TravelGoalCalculator() {
    }

    static Progress progress(BigDecimal target, LocalDate travelDate, DepositTotals totals, LocalDate today) {
        BigDecimal saved = totals.saved();
        BigDecimal remaining = atLeastZero(target.subtract(saved));

        // Meses para juntar: do mês atual até o mês anterior ao da viagem (o dinheiro fica pronto antes de ir).
        int monthsLeft = (int) Math.max(0, YearMonth.from(today).until(YearMonth.from(travelDate), ChronoUnit.MONTHS));

        if (remaining.signum() == 0) {
            return new Progress(saved, remaining, totals.savedThisMonth(), ZERO, monthsLeft, TravelGoalStatus.REACHED);
        }
        if (travelDate.isBefore(today)) {
            return new Progress(saved, remaining, totals.savedThisMonth(), ZERO, 0, TravelGoalStatus.EXPIRED);
        }

        // A parcela usa o que faltava no começo do mês: o que se guarda neste mês conta para a parcela dele,
        // em vez de diminuí-la. Viagem neste mês: falta tudo agora (divide por 1).
        BigDecimal remainingAtMonthStart = atLeastZero(target.subtract(saved.subtract(totals.savedThisMonth())));
        // Arredonda para cima: as parcelas somadas cobrem a meta, mesmo que sobrem centavos.
        BigDecimal monthlyAmount = remainingAtMonthStart.divide(
                BigDecimal.valueOf(Math.max(1, monthsLeft)), MoneyUtils.SCALE, RoundingMode.UP);

        return new Progress(saved, remaining, totals.savedThisMonth(), monthlyAmount, monthsLeft,
                TravelGoalStatus.ACTIVE);
    }

    private static BigDecimal atLeastZero(BigDecimal value) {
        return MoneyUtils.normalize(value.max(BigDecimal.ZERO));
    }
}
