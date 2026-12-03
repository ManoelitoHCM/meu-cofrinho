package com.meucofrinho.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

class BillingCycleTest {

    /** Fecha dia 10, vence dia 17 do mesmo mês. */
    private final BillingCycle closes10Due17 = new BillingCycle(10, 17);

    @Test
    void shouldUseSameMonthWhenPurchaseIsBeforeClosingDay() {
        assertThat(closes10Due17.statementMonthFor(LocalDate.of(2027, 3, 9))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldUseNextMonthWhenPurchaseIsOnClosingDay() {
        assertThat(closes10Due17.statementMonthFor(LocalDate.of(2027, 3, 10))).isEqualTo(YearMonth.of(2027, 4));
    }

    @Test
    void shouldUseNextMonthWhenPurchaseIsAfterClosingDay() {
        assertThat(closes10Due17.statementMonthFor(LocalDate.of(2027, 3, 25))).isEqualTo(YearMonth.of(2027, 4));
    }

    @Test
    void shouldRollOverToNextYear() {
        assertThat(closes10Due17.statementMonthFor(LocalDate.of(2027, 12, 15))).isEqualTo(YearMonth.of(2028, 1));
    }

    /** Fechamento no dia 31: em fevereiro de 2027 (28 dias), fecha no dia 28. */
    @Test
    void shouldCloseOnLastDayWhenMonthIsShorter() {
        BillingCycle closesOn31 = new BillingCycle(31, 10);

        assertThat(closesOn31.closingDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(closesOn31.statementMonthFor(LocalDate.of(2027, 2, 27))).isEqualTo(YearMonth.of(2027, 2));
        assertThat(closesOn31.statementMonthFor(LocalDate.of(2027, 2, 28))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldHandleLeapYear() {
        assertThat(new BillingCycle(31, 10).closingDateOf(YearMonth.of(2028, 2))).isEqualTo(LocalDate.of(2028, 2, 29));
    }

    @Test
    void shouldDueInSameMonthWhenDueDayIsAfterClosingDay() {
        assertThat(closes10Due17.dueDateOf(YearMonth.of(2027, 3))).isEqualTo(LocalDate.of(2027, 3, 17));
    }

    /** Fecha dia 25, vence dia 5: a fatura que fecha em março vence em abril. */
    @Test
    void shouldDueInNextMonthWhenDueDayIsBeforeClosingDay() {
        assertThat(new BillingCycle(25, 5).dueDateOf(YearMonth.of(2027, 3))).isEqualTo(LocalDate.of(2027, 4, 5));
    }

    @Test
    void shouldDueOnLastDayWhenMonthIsShorter() {
        assertThat(new BillingCycle(20, 31).dueDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 28));
    }

    @Test
    void shouldRejectInvalidDays() {
        assertThatThrownBy(() -> new BillingCycle(0, 10)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new BillingCycle(10, 32)).isInstanceOf(IllegalArgumentException.class);
    }
}
