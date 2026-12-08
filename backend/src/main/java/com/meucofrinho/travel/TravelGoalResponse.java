package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import com.meucofrinho.shared.MoneyUtils;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * A meta com o andamento calculado na leitura: guardado, quanto falta, a parcela do mês
 * (monthlyAmount, zero se atingida ou vencida) e quanto já foi guardado neste mês.
 *
 * Meta do casal (D-190): mine diz se quem vê criou a meta (só quem criou altera e apaga); shared, se
 * está dividida agora, com partnerName. myMonthlyAmount é a parte de quem vê (metade da parcela na meta
 * dividida), e savedByMe / savedByMeThisMonth, o que essa pessoa guardou. mySharePercent: a parte dela
 * na meta dividida, 50 ou a proporção da renda quando os dois aceitam (D-204); null se não é dividida.
 */
record TravelGoalResponse(
        UUID id,
        String name,
        BigDecimal targetAmount,
        LocalDate travelDate,
        BigDecimal saved,
        BigDecimal remaining,
        BigDecimal savedThisMonth,
        BigDecimal monthlyAmount,
        int monthsLeft,
        TravelGoalStatus status,
        boolean mine,
        boolean shared,
        @Schema(nullable = true) String partnerName,
        BigDecimal myMonthlyAmount,
        BigDecimal savedByMe,
        BigDecimal savedByMeThisMonth,
        @Schema(nullable = true) BigDecimal mySharePercent) {

    static TravelGoalResponse from(TravelGoal goal, TravelGoalCalculator.Progress progress, DepositTotals totals,
            GoalViewer viewer) {
        boolean shared = viewer.sharesNow(goal);
        return new TravelGoalResponse(
                goal.getId(),
                goal.getName(),
                goal.getTargetAmount(),
                goal.getTravelDate(),
                progress.saved(),
                progress.remaining(),
                progress.savedThisMonth(),
                progress.monthlyAmount(),
                progress.monthsLeft(),
                progress.status(),
                viewer.owns(goal),
                shared,
                shared ? viewer.partnerName() : null,
                progress.myMonthlyAmount(),
                totals.savedByMe(),
                totals.savedByMeThisMonth(),
                shared ? MoneyUtils.normalize(viewer.coupleShare().movePointRight(2)) : null);
    }
}
