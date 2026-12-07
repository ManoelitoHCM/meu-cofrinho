package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A meta com o andamento calculado na leitura: guardado, quanto falta, a parcela do mês
 * (monthlyAmount, zero se atingida ou vencida) e quanto já foi guardado neste mês.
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
        TravelGoalStatus status) {

    static TravelGoalResponse from(TravelGoal goal, TravelGoalCalculator.Progress progress) {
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
                progress.status());
    }
}
