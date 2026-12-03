package com.meucofrinho.invoice;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class BudgetStatusTest {

    @Test
    void shouldCalculateRemainingAndUsage() {
        BudgetStatus status = BudgetStatus.of(new BigDecimal("350.00"), new BigDecimal("400.00"));

        assertThat(status.remaining()).isEqualByComparingTo("50.00");
        assertThat(status.usagePercent()).isEqualByComparingTo("87.5");
        assertThat(status.overBudget()).isFalse();
    }

    @Test
    void shouldFlagOverBudgetWithNegativeRemaining() {
        BudgetStatus status = BudgetStatus.of(new BigDecimal("550.00"), new BigDecimal("500.00"));

        assertThat(status.overBudget()).isTrue();
        assertThat(status.remaining()).isEqualByComparingTo("-50.00");
        assertThat(status.usagePercent()).isEqualByComparingTo("110.0");
    }

    /** Gastar exatamente o teto não é estourar. */
    @Test
    void shouldNotFlagWhenSpentEqualsBudget() {
        assertThat(BudgetStatus.of(new BigDecimal("500.00"), new BigDecimal("500.00")).overBudget()).isFalse();
    }

    @Test
    void shouldReturnNullWithoutBudget() {
        assertThat(BudgetStatus.of(new BigDecimal("10.00"), null)).isNull();
    }
}
