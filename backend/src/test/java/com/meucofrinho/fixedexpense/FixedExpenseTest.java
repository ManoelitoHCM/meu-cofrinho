package com.meucofrinho.fixedexpense;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.meucofrinho.shared.BusinessRuleException;

class FixedExpenseTest {

    private static final UUID USER = UUID.randomUUID();

    @Test
    void monthlyShouldOccurEveryMonthWithinPeriod() {
        FixedExpense ipva = expense(Frequency.MONTHLY, null, YearMonth.of(2027, 1), YearMonth.of(2027, 3));

        assertThat(ipva.occursIn(YearMonth.of(2026, 12))).isFalse();
        assertThat(ipva.occursIn(YearMonth.of(2027, 1))).isTrue();
        assertThat(ipva.occursIn(YearMonth.of(2027, 3))).isTrue();
        assertThat(ipva.occursIn(YearMonth.of(2027, 4))).isFalse();
    }

    @Test
    void monthlyWithoutEndShouldOccurForever() {
        FixedExpense rent = expense(Frequency.MONTHLY, null, YearMonth.of(2027, 1), null);

        assertThat(rent.occursIn(YearMonth.of(2035, 7))).isTrue();
    }

    @Test
    void yearlyShouldOccurOnlyInDueMonth() {
        FixedExpense iptu = expense(Frequency.YEARLY, 2, YearMonth.of(2027, 1), null);

        assertThat(iptu.occursIn(YearMonth.of(2027, 2))).isTrue();
        assertThat(iptu.occursIn(YearMonth.of(2027, 3))).isFalse();
        assertThat(iptu.occursIn(YearMonth.of(2028, 2))).isTrue();
    }

    @Test
    void shouldChargeOnLastDayWhenMonthIsShorter() {
        FixedExpense expense = new FixedExpense(USER, request(31, Frequency.MONTHLY, null, YearMonth.of(2027, 1), null));

        assertThat(expense.chargeDateIn(YearMonth.of(2027, 2))).isEqualTo(LocalDate.of(2027, 2, 28));
    }

    @Test
    void shouldRequireDueMonthForYearly() {
        assertThatThrownBy(() -> expense(Frequency.YEARLY, null, YearMonth.of(2027, 1), null))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void shouldIgnoreDueMonthForMonthly() {
        assertThat(expense(Frequency.MONTHLY, 5, YearMonth.of(2027, 1), null).getDueMonth()).isNull();
    }

    @Test
    void shouldRejectEndBeforeStart() {
        assertThatThrownBy(() -> expense(Frequency.MONTHLY, null, YearMonth.of(2027, 5), YearMonth.of(2027, 4)))
                .isInstanceOf(BusinessRuleException.class);
    }

    private static FixedExpense expense(Frequency frequency, Integer dueMonth, YearMonth start, YearMonth end) {
        return new FixedExpense(USER, request(10, frequency, dueMonth, start, end));
    }

    private static FixedExpenseRequest request(int dueDay, Frequency frequency, Integer dueMonth,
            YearMonth start, YearMonth end) {
        return new FixedExpenseRequest("Conta", new BigDecimal("100.00"), dueDay, frequency, dueMonth,
                start, end, null, null);
    }
}
