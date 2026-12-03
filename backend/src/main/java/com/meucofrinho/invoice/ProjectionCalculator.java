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
 * Monta a projeção a partir de valores já calculados. Lógica pura, sem Spring:
 * recebe os dados prontos e devolve a resposta, então é testada sem banco.
 */
final class ProjectionCalculator {

    /** O que a projeção precisa saber de cada cartão. */
    record CardInfo(UUID id, String name, BigDecimal monthlyBudget) {
    }

    private ProjectionCalculator() {
    }

    /**
     * @param cardTotals         valores por cartão e mês de fatura; o mesmo par pode vir repetido
     *                           (parcelas e contas fixas) e é somado
     * @param otherFixedExpenses contas pagas fora do cartão, por mês do calendário
     */
    static ProjectionResponse calculate(YearMonth from, int months, List<CardInfo> cards,
            List<MonthlyCardTotal> cardTotals, Map<YearMonth, BigDecimal> otherFixedExpenses) {

        Map<UUID, Map<YearMonth, BigDecimal>> byCard = new HashMap<>();
        for (MonthlyCardTotal total : cardTotals) {
            byCard.computeIfAbsent(total.cardId(), id -> new HashMap<>())
                    .merge(total.statementMonth(), total.total(), BigDecimal::add);
        }

        BigDecimal combinedBudget = combinedBudget(cards);
        List<ProjectionResponse.Month> result = new ArrayList<>(months);

        for (int i = 0; i < months; i++) {
            YearMonth month = from.plusMonths(i);
            BigDecimal cardsTotal = BigDecimal.ZERO;
            List<ProjectionResponse.CardTotal> perCard = new ArrayList<>(cards.size());

            for (CardInfo card : cards) {
                BigDecimal cardTotal = MoneyUtils.normalize(
                        byCard.getOrDefault(card.id(), Map.of()).getOrDefault(month, BigDecimal.ZERO));
                cardsTotal = cardsTotal.add(cardTotal);
                perCard.add(new ProjectionResponse.CardTotal(card.id(), card.name(), cardTotal,
                        BudgetStatus.of(cardTotal, card.monthlyBudget())));
            }

            BigDecimal other = MoneyUtils.normalize(otherFixedExpenses.getOrDefault(month, BigDecimal.ZERO));
            BigDecimal normalizedCards = MoneyUtils.normalize(cardsTotal);
            result.add(new ProjectionResponse.Month(
                    month.toString(),
                    MoneyUtils.normalize(normalizedCards.add(other)),
                    normalizedCards,
                    other,
                    BudgetStatus.of(normalizedCards, combinedBudget),
                    List.copyOf(perCard)));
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
