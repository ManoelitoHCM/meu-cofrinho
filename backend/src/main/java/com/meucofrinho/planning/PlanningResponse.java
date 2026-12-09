package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Sobra de cada mês, do mês atual em diante (D-162), a divisão do que guardar (D-189)
 * e o saldo estimado da conta (D-233).
 *
 * income: rendas que entram no mês.
 * committed: faturas dos cartões mais contas pagas fora do cartão (os números da projeção).
 * savingsTarget: quanto a meta de guardar pede no mês (zero sem meta).
 * travelSavings: as parcelas das metas de viagem no mês. Saem da meta de guardar.
 * generalSavings: a poupança, o que sobra da meta depois das viagens (zero se as viagens passarem da meta).
 * leftover = income - committed: o que sobra antes de guardar.
 * freeToSpend = leftover - travelSavings - generalSavings: o que sobra depois de guardar. Negativo = falta dinheiro.
 * estimatedBalance = saldo do mês anterior + freeToSpend: quanto deve ter na conta no fim do mês, se a pessoa
 * não gastar o que está livre. null sem openingBalance.
 *
 * travelGoals: as metas em andamento, com a parcela e o último mês em que ela entra (AAAA-MM). Na meta
 * dividida com o parceiro (shared), a parcela é a parte de quem pergunta (D-190).
 */
record PlanningResponse(
        @Schema(nullable = true) SavingsGoalResponse savingsGoal,
        @Schema(nullable = true) OpeningBalanceResponse openingBalance,
        List<PlanningTravelGoal> travelGoals,
        List<PlanningMonth> months) {

    /** "PlanningMonth", e não "Month": a projeção já usa esse nome no contrato. */
    record PlanningMonth(
            String month,
            BigDecimal income,
            BigDecimal committed,
            BigDecimal savingsTarget,
            BigDecimal travelSavings,
            BigDecimal generalSavings,
            BigDecimal leftover,
            BigDecimal freeToSpend,
            @Schema(nullable = true) BigDecimal estimatedBalance) {
    }

    /** Nome próprio no contrato pelo mesmo motivo do PlanningMonth. */
    record PlanningTravelGoal(String name, BigDecimal monthlyAmount, String lastMonth, boolean shared) {
    }
}
