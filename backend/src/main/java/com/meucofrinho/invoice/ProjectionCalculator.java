package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.meucofrinho.purchase.InstallmentQueries.MonthlyCardTotal;
import com.meucofrinho.shared.MoneyUtils;

/**
 * Monta a projeção a partir dos totais já somados pelo banco. Lógica pura, sem Spring:
 * recebe os dados prontos e devolve a resposta, então é testada sem banco.
 */
final class ProjectionCalculator {

    /** O que a projeção precisa saber de cada cartão. */
    record CardInfo(UUID id, String name, BigDecimal monthlyBudget) {
    }

    private ProjectionCalculator() {
    }

    static ProjectionResponse calculate(YearMonth from, int months, List<CardInfo> cards,
            List<MonthlyCardTotal> totals) {

        Map<UUID, Map<YearMonth, BigDecimal>> byCard = new HashMap<>();
        for (MonthlyCardTotal total : totals) {
            byCard.computeIfAbsent(total.cardId(), id -> new HashMap<>()).put(total.statementMonth(), total.total());
        }

        BigDecimal combinedBudget = combinedBudget(cards);
        List<ProjectionResponse.Month> result = new ArrayList<>(months);

        for (int i = 0; i < months; i++) {
            YearMonth month = from.plusMonths(i);
            BigDecimal monthTotal = BigDecimal.ZERO;
            List<ProjectionResponse.CardTotal> cardTotals = new ArrayList<>(cards.size());

            for (CardInfo card : cards) {
                BigDecimal cardTotal = MoneyUtils.normalize(
                        byCard.getOrDefault(card.id(), Map.of()).getOrDefault(month, BigDecimal.ZERO));
                monthTotal = monthTotal.add(cardTotal);
                cardTotals.add(new ProjectionResponse.CardTotal(card.id(), card.name(), cardTotal,
                        BudgetStatus.of(cardTotal, card.monthlyBudget())));
            }

            BigDecimal normalizedTotal = MoneyUtils.normalize(monthTotal);
            result.add(new ProjectionResponse.Month(month.toString(), normalizedTotal,
                    BudgetStatus.of(normalizedTotal, combinedBudget), List.copyOf(cardTotals)));
        }

        return new ProjectionResponse(from.toString(), from.plusMonths(months - 1L).toString(), List.copyOf(result));
    }

    private static BigDecimal combinedBudget(List<CardInfo> cards) {
        return cards.stream()
                .map(CardInfo::monthlyBudget)
                .filter(budget -> budget != null)
                .reduce(BigDecimal::add)
                .map(MoneyUtils::normalize)
                .orElse(null);
    }
}
