package com.meucofrinho.invoice;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.meucofrinho.invoice.ProjectionCalculator.CardInfo;
import com.meucofrinho.purchase.InstallmentQueries.MonthlyCardTotal;

class ProjectionCalculatorTest {

    private static final YearMonth JAN = YearMonth.of(2027, 1);
    private static final UUID NUBANK = UUID.randomUUID();
    private static final UUID INTER = UUID.randomUUID();

    private final List<CardInfo> cards = List.of(
            new CardInfo(NUBANK, "Nubank", new BigDecimal("500.00")),
            new CardInfo(INTER, "Inter", null));

    @Test
    void shouldReturnOneEntryPerMonthIncludingEmptyMonths() {
        ProjectionResponse projection = ProjectionCalculator.calculate(JAN, 12, cards, List.of(), Map.of());

        assertThat(projection.months()).hasSize(12);
        assertThat(projection.fromMonth()).isEqualTo("2027-01");
        assertThat(projection.toMonth()).isEqualTo("2027-12");
        assertThat(projection.months()).allSatisfy(month -> assertThat(month.total()).isEqualByComparingTo("0"));
    }

    @Test
    void shouldSumCardsPerMonth() {
        List<MonthlyCardTotal> totals = List.of(
                new MonthlyCardTotal(NUBANK, JAN, new BigDecimal("300.00")),
                new MonthlyCardTotal(INTER, JAN, new BigDecimal("120.50")),
                new MonthlyCardTotal(NUBANK, JAN.plusMonths(1), new BigDecimal("600.00")));

        ProjectionResponse projection = ProjectionCalculator.calculate(JAN, 3, cards, totals, Map.of());

        assertThat(projection.months().get(0).total()).isEqualByComparingTo("420.50");
        assertThat(projection.months().get(1).total()).isEqualByComparingTo("600.00");
        assertThat(projection.months().get(2).total()).isEqualByComparingTo("0");
    }

    @Test
    void shouldFlagOverBudgetPerCard() {
        List<MonthlyCardTotal> totals = List.of(new MonthlyCardTotal(NUBANK, JAN, new BigDecimal("600.00")));

        ProjectionResponse.Month january = ProjectionCalculator.calculate(JAN, 1, cards, totals, Map.of()).months().getFirst();

        ProjectionResponse.CardTotal nubank = january.cards().stream()
                .filter(card -> card.cardId().equals(NUBANK)).findFirst().orElseThrow();
        ProjectionResponse.CardTotal inter = january.cards().stream()
                .filter(card -> card.cardId().equals(INTER)).findFirst().orElseThrow();

        assertThat(nubank.budget().overBudget()).isTrue();
        assertThat(inter.budget()).isNull();
    }

    @Test
    void shouldIgnoreTotalsOfUnknownCards() {
        List<MonthlyCardTotal> totals = List.of(new MonthlyCardTotal(UUID.randomUUID(), JAN, new BigDecimal("999.00")));

        assertThat(ProjectionCalculator.calculate(JAN, 1, cards, totals, Map.of()).months().getFirst().total())
                .isEqualByComparingTo("0");
    }

    /** Parcelas e conta fixa no mesmo cartão e mês chegam como linhas separadas e são somadas. */
    @Test
    void shouldSumRepeatedCardAndMonth() {
        List<MonthlyCardTotal> totals = List.of(
                new MonthlyCardTotal(NUBANK, JAN, new BigDecimal("300.00")),
                new MonthlyCardTotal(NUBANK, JAN, new BigDecimal("99.90")));

        assertThat(ProjectionCalculator.calculate(JAN, 1, cards, totals, Map.of()).months().getFirst().cardsTotal())
                .isEqualByComparingTo("399.90");
    }

    @Test
    void shouldAddExpensesOutsideCardsToTotalButNotToBudget() {
        List<MonthlyCardTotal> totals = List.of(new MonthlyCardTotal(NUBANK, JAN, new BigDecimal("450.00")));

        ProjectionResponse.Month january = ProjectionCalculator
                .calculate(JAN, 1, cards, totals, Map.of(JAN, new BigDecimal("1200.00"))).months().getFirst();

        assertThat(january.cardsTotal()).isEqualByComparingTo("450.00");
        assertThat(january.otherFixedExpenses()).isEqualByComparingTo("1200.00");
        assertThat(january.total()).isEqualByComparingTo("1650.00");
        // O teto (R$ 500) compara só o que passa nos cartões.
        assertThat(january.budget().overBudget()).isFalse();
    }

    @Test
    void shouldHaveNoBudgetWhenNoCardHasOne() {
        List<CardInfo> withoutBudget = List.of(new CardInfo(INTER, "Inter", null));

        assertThat(ProjectionCalculator.calculate(JAN, 1, withoutBudget, List.of(), Map.of()).months().getFirst().budget())
                .isNull();
    }
}
