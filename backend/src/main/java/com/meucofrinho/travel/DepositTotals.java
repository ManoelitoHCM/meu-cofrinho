package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.util.UUID;

import com.meucofrinho.shared.MoneyUtils;

/**
 * Soma dos aportes de uma meta: o total e a parte guardada no mês atual, de todo mundo e só de quem
 * está vendo (na meta do casal, cada um guarda a sua parte, D-190).
 * A consulta devolve null quando nenhum aporte entra na soma; aqui vira zero.
 */
record DepositTotals(UUID goalId, BigDecimal saved, BigDecimal savedThisMonth, BigDecimal savedByMe,
        BigDecimal savedByMeThisMonth) {

    static final DepositTotals NONE = new DepositTotals(null, null, null, null, null);

    DepositTotals {
        saved = zeroIfNull(saved);
        savedThisMonth = zeroIfNull(savedThisMonth);
        savedByMe = zeroIfNull(savedByMe);
        savedByMeThisMonth = zeroIfNull(savedByMeThisMonth);
    }

    private static BigDecimal zeroIfNull(BigDecimal value) {
        return MoneyUtils.normalize(value == null ? BigDecimal.ZERO : value);
    }
}
