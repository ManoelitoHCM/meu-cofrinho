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

    /**
     * myMonthlyAmount: a parte de quem está vendo; na meta dividida, metade da parcela (D-190) ou a
     * proporção da renda, quando os dois aceitam (D-204).
     */
    record Progress(
            BigDecimal saved,
            BigDecimal remaining,
            BigDecimal savedThisMonth,
            BigDecimal monthlyAmount,
            BigDecimal myMonthlyAmount,
            int monthsLeft,
            TravelGoalStatus status) {
    }

    private static final BigDecimal ZERO = MoneyUtils.normalize(BigDecimal.ZERO);

    private TravelGoalCalculator() {
    }

    /** myShare: a fração da parcela que é de quem está vendo (1 na meta que não é dividida). */
    static Progress progress(BigDecimal target, LocalDate travelDate, DepositTotals totals, LocalDate today,
            BigDecimal myShare) {
        BigDecimal saved = totals.saved();
        BigDecimal remaining = atLeastZero(target.subtract(saved));

        // Meses para juntar: do mês atual até o mês anterior ao da viagem (o dinheiro fica pronto antes de ir).
        long months = Math.max(0L, YearMonth.from(today).until(YearMonth.from(travelDate), ChronoUnit.MONTHS));
        int monthsLeft = (int) Math.min(Integer.MAX_VALUE, months);

        if (remaining.signum() == 0) {
            return new Progress(saved, remaining, totals.savedThisMonth(), ZERO, ZERO, monthsLeft,
                    TravelGoalStatus.REACHED);
        }
        if (travelDate.isBefore(today)) {
            return new Progress(saved, remaining, totals.savedThisMonth(), ZERO, ZERO, 0, TravelGoalStatus.EXPIRED);
        }

        // A parcela usa o que faltava no começo do mês: o que se guarda neste mês conta para a parcela dele,
        // em vez de diminuí-la. Viagem neste mês: falta tudo agora (divide por 1).
        BigDecimal remainingAtMonthStart = atLeastZero(target.subtract(saved.subtract(totals.savedThisMonth())));
        // Arredonda para cima: as parcelas somadas cobrem a meta, mesmo que sobrem centavos.
        BigDecimal monthlyAmount = remainingAtMonthStart.divide(
                BigDecimal.valueOf(Math.max(1, monthsLeft)), MoneyUtils.SCALE, RoundingMode.UP);

        // Dividida: cada um guarda a sua parte, também arredondada para cima (as duas cobrem a parcela).
        BigDecimal myMonthlyAmount = monthlyAmount.multiply(myShare).setScale(MoneyUtils.SCALE, RoundingMode.UP);

        return new Progress(saved, remaining, totals.savedThisMonth(), monthlyAmount, myMonthlyAmount, monthsLeft,
                TravelGoalStatus.ACTIVE);
    }

    /**
     * Último mês em que se guarda para a meta: o mês anterior ao da viagem, ou o atual quando a
     * viagem é neste mês (a parcela dele é tudo o que falta).
     */
    static YearMonth lastSavingMonth(LocalDate travelDate, LocalDate today) {
        YearMonth beforeTrip = YearMonth.from(travelDate).minusMonths(1);
        YearMonth thisMonth = YearMonth.from(today);
        return beforeTrip.isBefore(thisMonth) ? thisMonth : beforeTrip;
    }

    private static BigDecimal atLeastZero(BigDecimal value) {
        return MoneyUtils.normalize(value.max(BigDecimal.ZERO));
    }
}
