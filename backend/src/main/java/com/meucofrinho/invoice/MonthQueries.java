package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

/**
 * API pública do módulo invoice para o fechamento do mês (D-202): os totais de um mês qualquer,
 * passado ou futuro, com os mesmos números da projeção, e a soma por categoria.
 */
@Service
public class MonthQueries {

    /** A fatura do cartão que fecha no mês e o teto dele (null sem teto). */
    public record CardMonth(UUID cardId, String cardName, BigDecimal total, BigDecimal budget) {
    }

    public record MonthTotals(YearMonth month, BigDecimal total, BigDecimal cardsTotal,
            BigDecimal otherFixedExpenses, List<CardMonth> cards) {
    }

    /** categoryId null reúne o que não tem categoria. */
    public record CategoryMonth(UUID categoryId, BigDecimal total) {
    }

    private final InvoiceService invoiceService;

    MonthQueries(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    /** De from em diante, um item por mês (mês sem gasto vem com zero). */
    public List<MonthTotals> totals(UUID userId, YearMonth from, int months) {
        return invoiceService.projection(userId, from, months).months().stream()
                .map(month -> new MonthTotals(YearMonth.parse(month.statementMonth()), month.total(),
                        month.cardsTotal(), month.otherFixedExpenses(), month.cards().stream()
                                .map(card -> new CardMonth(card.cardId(), card.cardName(), card.total(),
                                        card.budget() == null ? null : card.budget().budget()))
                                .toList()))
                .toList();
    }

    /** Do maior total para o menor. */
    public List<CategoryMonth> categories(UUID userId, YearMonth month) {
        return invoiceService.categoryTotalsOf(userId, month).stream()
                .map(category -> new CategoryMonth(category.categoryId(), category.total()))
                .toList();
    }
}
