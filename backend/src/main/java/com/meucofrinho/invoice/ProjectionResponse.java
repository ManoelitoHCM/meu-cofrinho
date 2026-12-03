package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Projeção mês a mês, do mês atual em diante.
 *
 * cardsTotal: soma das faturas dos cartões (compras + contas fixas pagas no cartão).
 * otherFixedExpenses: contas fixas pagas fora do cartão.
 * total: tudo o que está comprometido no mês.
 * budget compara só cardsTotal com a soma dos tetos; vem null se nenhum cartão tem teto.
 */
record ProjectionResponse(String fromMonth, String toMonth, List<Month> months) {

    record Month(
            String statementMonth,
            BigDecimal total,
            BigDecimal cardsTotal,
            BigDecimal otherFixedExpenses,
            @Schema(nullable = true) BudgetStatus budget,
            List<CardTotal> cards) {
    }

    record CardTotal(UUID cardId, String cardName, BigDecimal total, @Schema(nullable = true) BudgetStatus budget) {
    }
}
