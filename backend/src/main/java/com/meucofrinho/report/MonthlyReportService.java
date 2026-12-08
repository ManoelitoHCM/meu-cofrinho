package com.meucofrinho.report;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.category.CategoryService;
import com.meucofrinho.invoice.MonthQueries;
import com.meucofrinho.invoice.MonthQueries.CategoryMonth;
import com.meucofrinho.invoice.MonthQueries.MonthTotals;
import com.meucofrinho.report.MonthlyReportResponse.ReportCard;
import com.meucofrinho.report.MonthlyReportResponse.ReportCategory;
import com.meucofrinho.report.MonthlyReportResponse.ReportNextMonth;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.DateBounds;
import com.meucofrinho.travel.TravelQueries;

@Service
@Transactional(readOnly = true)
class MonthlyReportService {

    static final String WITHOUT_CATEGORY = "Sem categoria";

    private final MonthQueries monthQueries;
    private final CategoryService categoryService;
    private final TravelQueries travelQueries;
    private final Clock clock;

    MonthlyReportService(MonthQueries monthQueries, CategoryService categoryService, TravelQueries travelQueries,
            Clock clock) {
        this.monthQueries = monthQueries;
        this.categoryService = categoryService;
        this.travelQueries = travelQueries;
        this.clock = clock;
    }

    /** O mês que acabou: o padrão quando a tela abre sem escolher. */
    YearMonth lastClosedMonth() {
        return YearMonth.now(clock).minusMonths(1);
    }

    MonthlyReportResponse monthly(UUID userId, YearMonth month) {
        DateBounds.requireValid(month, "Mês inválido.");
        if (month.isAfter(YearMonth.now(clock))) {
            throw new BusinessRuleException(
                    "O fechamento é de um mês que já começou. Para os próximos, veja a projeção.");
        }
        // Anterior, o mês e o seguinte, numa conta só.
        List<MonthTotals> totals = monthQueries.totals(userId, month.minusMonths(1), 3);
        MonthTotals previous = totals.get(0);
        MonthTotals current = totals.get(1);
        MonthTotals next = totals.get(2);

        List<ReportCard> cards = current.cards().stream()
                .map(card -> new ReportCard(card.cardId(), card.cardName(), card.total(), card.budget(),
                        card.budget() != null && card.total().compareTo(card.budget()) > 0))
                .toList();

        return new MonthlyReportResponse(
                month.toString(),
                current.total(),
                previous.total(),
                current.cardsTotal(),
                current.otherFixedExpenses(),
                cards,
                categories(userId, month),
                travelQueries.depositedIn(userId, month),
                new ReportNextMonth(next.month().toString(), next.total()));
    }

    /**
     * As categorias do mês e as do anterior, juntas: a que zerou também aparece ("antes R$ 200").
     * Do maior total do mês para o menor; no empate, pelo total do anterior.
     */
    private List<ReportCategory> categories(UUID userId, YearMonth month) {
        Map<UUID, BigDecimal> current = asMap(monthQueries.categories(userId, month));
        Map<UUID, BigDecimal> previous = asMap(monthQueries.categories(userId, month.minusMonths(1)));
        Map<UUID, String> names = categoryService.namesById(userId);

        Set<UUID> ids = new LinkedHashSet<>(current.keySet());
        ids.addAll(previous.keySet());
        return ids.stream()
                .map(id -> new ReportCategory(id, nameOf(id, names), current.getOrDefault(id, BigDecimal.ZERO),
                        previous.getOrDefault(id, BigDecimal.ZERO)))
                .sorted(Comparator.comparing(ReportCategory::total)
                        .thenComparing(ReportCategory::previousTotal)
                        .reversed())
                .toList();
    }

    private static String nameOf(UUID categoryId, Map<UUID, String> names) {
        return categoryId == null ? WITHOUT_CATEGORY : names.getOrDefault(categoryId, WITHOUT_CATEGORY);
    }

    private static Map<UUID, BigDecimal> asMap(List<CategoryMonth> categories) {
        // HashMap aceita a chave null ("sem categoria").
        Map<UUID, BigDecimal> result = new HashMap<>();
        categories.forEach(category -> result.put(category.categoryId(), category.total()));
        return result;
    }
}
