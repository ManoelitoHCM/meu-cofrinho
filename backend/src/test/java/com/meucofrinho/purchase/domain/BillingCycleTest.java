package com.meucofrinho.purchase.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

class BillingCycleTest {

    private final BillingCycle closesOnDay10 = new BillingCycle(10);

    @Test
    void shouldUseSameMonthWhenPurchaseIsBeforeClosingDay() {
        assertThat(closesOnDay10.statementMonthFor(LocalDate.of(2027, 3, 9))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldUseNextMonthWhenPurchaseIsOnClosingDay() {
        assertThat(closesOnDay10.statementMonthFor(LocalDate.of(2027, 3, 10))).isEqualTo(YearMonth.of(2027, 4));
    }

    @Test
    void shouldUseNextMonthWhenPurchaseIsAfterClosingDay() {
        assertThat(closesOnDay10.statementMonthFor(LocalDate.of(2027, 3, 25))).isEqualTo(YearMonth.of(2027, 4));
    }

    @Test
    void shouldRollOverToNextYear() {
        assertThat(closesOnDay10.statementMonthFor(LocalDate.of(2027, 12, 15))).isEqualTo(YearMonth.of(2028, 1));
    }

    /** Fechamento no dia 31: em fevereiro de 2027 (28 dias), fecha no dia 28. */
    @Test
    void shouldCloseOnLastDayWhenMonthIsShorter() {
        BillingCycle closesOnDay31 = new BillingCycle(31);

        assertThat(closesOnDay31.closingDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(closesOnDay31.statementMonthFor(LocalDate.of(2027, 2, 27))).isEqualTo(YearMonth.of(2027, 2));
        assertThat(closesOnDay31.statementMonthFor(LocalDate.of(2027, 2, 28))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldHandleLeapYear() {
        assertThat(new BillingCycle(31).closingDateOf(YearMonth.of(2028, 2))).isEqualTo(LocalDate.of(2028, 2, 29));
    }

    @Test
    void shouldRejectInvalidClosingDay() {
        assertThatThrownBy(() -> new BillingCycle(0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new BillingCycle(32)).isInstanceOf(IllegalArgumentException.class);
    }
}
