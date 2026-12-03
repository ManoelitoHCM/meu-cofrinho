package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Projeção mês a mês, do mês atual em diante, com o total de cada cartão.
 * budget do mês soma os tetos dos cartões que têm teto; vem null se nenhum tem.
 */
record ProjectionResponse(String fromMonth, String toMonth, List<Month> months) {

    record Month(String statementMonth, BigDecimal total, BudgetStatus budget, List<CardTotal> cards) {
    }

    record CardTotal(UUID cardId, String cardName, BigDecimal total, BudgetStatus budget) {
    }
}
