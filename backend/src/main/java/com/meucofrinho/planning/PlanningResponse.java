package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Sobra de cada mês, do mês atual em diante (D-162).
 *
 * income: rendas que entram no mês.
 * committed: faturas dos cartões mais contas pagas fora do cartão (os números da projeção).
 * savingsTarget: quanto a meta manda guardar no mês (zero sem meta).
 * leftover = income - committed: o que sobra antes de guardar.
 * freeToSpend = leftover - savingsTarget: o que sobra depois de guardar. Negativo = falta dinheiro.
 */
record PlanningResponse(@Schema(nullable = true) SavingsGoalResponse savingsGoal, List<PlanningMonth> months) {

    /** "PlanningMonth", e não "Month": a projeção já usa esse nome no contrato. */
    record PlanningMonth(
            String month,
            BigDecimal income,
            BigDecimal committed,
            BigDecimal savingsTarget,
            BigDecimal leftover,
            BigDecimal freeToSpend) {
    }
}
