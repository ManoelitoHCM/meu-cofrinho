package com.meucofrinho.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

class BillingCycleTest {

    /** Vence dia 17 e fecha 7 dias antes: o fechamento cai sempre no dia 10 do mesmo mês. */
    private final BillingCycle due17 = new BillingCycle(17, 7);

    /** Vence dia 5 e fecha 7 dias antes (como o Nubank): o fechamento cai no mês anterior ao vencimento. */
    private final BillingCycle due5 = new BillingCycle(5, 7);

    @Test
    void shouldUseSameMonthWhenPurchaseIsBeforeClosing() {
        assertThat(due17.statementMonthFor(LocalDate.of(2027, 3, 9))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldUseNextMonthWhenPurchaseIsOnClosingDay() {
        assertThat(due17.statementMonthFor(LocalDate.of(2027, 3, 10))).isEqualTo(YearMonth.of(2027, 4));
    }

    @Test
    void shouldRollOverToNextYear() {
        assertThat(due17.statementMonthFor(LocalDate.of(2027, 12, 15))).isEqualTo(YearMonth.of(2028, 1));
    }

    @Test
    void shouldDueInSameMonthWhenClosingAndDueAreInTheSameMonth() {
        assertThat(due17.closingDateOf(YearMonth.of(2027, 3))).isEqualTo(LocalDate.of(2027, 3, 10));
        assertThat(due17.dueDateOf(YearMonth.of(2027, 3))).isEqualTo(LocalDate.of(2027, 3, 17));
    }

    /** O fechamento acompanha o tamanho do mês anterior ao vencimento: 29/03, 28/04 e 26/02. */
    @Test
    void shouldMoveClosingDateWithTheLengthOfTheMonth() {
        assertThat(due5.closingDateOf(YearMonth.of(2027, 3))).isEqualTo(LocalDate.of(2027, 3, 29));
        assertThat(due5.closingDateOf(YearMonth.of(2027, 4))).isEqualTo(LocalDate.of(2027, 4, 28));
        assertThat(due5.closingDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 26));
        assertThat(due5.dueDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 3, 5));
    }

    /** O caso de fevereiro: com o dia de fechamento fixo, 26 e 27/02 entravam na fatura errada. */
    @Test
    void shouldPutFebruaryPurchasesAfterClosingInTheNextStatement() {
        assertThat(due5.statementMonthFor(LocalDate.of(2027, 2, 25))).isEqualTo(YearMonth.of(2027, 2));
        assertThat(due5.statementMonthFor(LocalDate.of(2027, 2, 26))).isEqualTo(YearMonth.of(2027, 3));
        assertThat(due5.statementMonthFor(LocalDate.of(2027, 2, 27))).isEqualTo(YearMonth.of(2027, 3));
    }

    @Test
    void shouldHandleLeapYear() {
        assertThat(due5.closingDateOf(YearMonth.of(2028, 2))).isEqualTo(LocalDate.of(2028, 2, 27));
    }

    /** Vencimento dia 31: em fevereiro vence no último dia, e o fechamento conta a partir dele. */
    @Test
    void shouldDueOnLastDayWhenMonthIsShorter() {
        BillingCycle due31 = new BillingCycle(31, 7);

        assertThat(due31.dueDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(due31.closingDateOf(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 21));
    }

    /** Cada mês tem exatamente um fechamento, sempre depois do anterior: nenhuma compra fica sem fatura. */
    @Test
    void shouldHaveOneClosingPerMonthForEveryValidConfiguration() {
        for (int dueDay = 1; dueDay <= 31; dueDay++) {
            for (int daysBefore = 1; daysBefore <= BillingCycle.MAX_CLOSING_DAYS_BEFORE_DUE; daysBefore++) {
                BillingCycle cycle = new BillingCycle(dueDay, daysBefore);
                YearMonth month = YearMonth.of(2027, 1);
                for (int i = 0; i < 24; i++, month = month.plusMonths(1)) {
                    LocalDate closing = cycle.closingDateOf(month);
                    assertThat(YearMonth.from(closing)).isEqualTo(month);
                    assertThat(cycle.closingDateOf(month.plusMonths(1))).isAfter(closing);
                }
            }
        }
    }

    @Test
    void shouldRejectInvalidValues() {
        assertThatThrownBy(() -> new BillingCycle(0, 7)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new BillingCycle(32, 7)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new BillingCycle(10, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new BillingCycle(10, 16)).isInstanceOf(IllegalArgumentException.class);
    }
}
