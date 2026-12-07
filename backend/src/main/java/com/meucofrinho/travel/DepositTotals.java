package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.util.UUID;

import com.meucofrinho.shared.MoneyUtils;

/**
 * Soma dos aportes de uma meta: o total e a parte guardada no mês atual.
 * A consulta devolve null quando nenhum aporte entra na soma; aqui vira zero.
 */
record DepositTotals(UUID goalId, BigDecimal saved, BigDecimal savedThisMonth) {

    static final DepositTotals NONE = new DepositTotals(null, BigDecimal.ZERO, BigDecimal.ZERO);

    DepositTotals {
        saved = MoneyUtils.normalize(saved == null ? BigDecimal.ZERO : saved);
        savedThisMonth = MoneyUtils.normalize(savedThisMonth == null ? BigDecimal.ZERO : savedThisMonth);
    }
}
