package com.meucofrinho.planning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.meucofrinho.invoice.CommitmentQueries.MonthlyCommitment;
import com.meucofrinho.planning.PlanningResponse.PlanningMonth;
import com.meucofrinho.shared.BusinessRuleException;

class PlanningCalculatorTest {

    private static final YearMonth NOV = YearMonth.of(2027, 11);
    private static final UUID USER = UUID.randomUUID();

    /** Novembro, dezembro e janeiro, com R$ 3.000,00 comprometidos em cada um. */
    private final List<MonthlyCommitment> threeMonths = List.of(
            commitment(NOV, "3000.00"),
            commitment(NOV.plusMonths(1), "3000.00"),
            commitment(NOV.plusMonths(2), "3000.00"));

    private final Income salary = income(IncomeFrequency.MONTHLY, null, "5000.00", NOV, null);

    @Test
    void shouldReturnOneMonthPerCommitmentInOrder() {
        List<PlanningMonth> months = PlanningCalculator.calculate(threeMonths, List.of(salary), null);

        assertThat(months).extracting(PlanningMonth::month).containsExactly("2027-11", "2027-12", "2028-01");
    }

    @Test
    void shouldComputeLeftoverWithoutGoal() {
        PlanningMonth november = PlanningCalculator.calculate(threeMonths, List.of(salary), null).getFirst();

        assertThat(november.income()).isEqualByComparingTo("5000.00");
        assertThat(november.committed()).isEqualByComparingTo("3000.00");
        assertThat(november.savingsTarget()).isEqualByComparingTo("0");
        assertThat(november.leftover()).isEqualByComparingTo("2000.00");
        assertThat(november.freeToSpend()).isEqualByComparingTo("2000.00");
    }

    @Test
    void shouldAddYearlyIncomeOnlyInItsMonth() {
        Income thirteenth = income(IncomeFrequency.YEARLY, 12, "5000.00", NOV, null);

        List<PlanningMonth> months = PlanningCalculator.calculate(threeMonths, List.of(salary, thirteenth), null);

        assertThat(months).extracting(PlanningMonth::income).map(BigDecimal::toPlainString)
                .containsExactly("5000.00", "10000.00", "5000.00");
    }

    @Test
    void shouldRespectIncomePeriod() {
        Income freelance = income(IncomeFrequency.MONTHLY, null, "800.00", NOV.plusMonths(1), NOV.plusMonths(1));

        List<PlanningMonth> months = PlanningCalculator.calculate(threeMonths, List.of(freelance), null);

        assertThat(months).extracting(PlanningMonth::income).map(BigDecimal::toPlainString)
                .containsExactly("0.00", "800.00", "0.00");
    }

    @Test
    void shouldSaveFixedAmountEvenWhenItDoesNotFit() {
        SavingsGoal goal = goal(SavingsGoalMode.AMOUNT, "2500.00");

        PlanningMonth november = PlanningCalculator.calculate(threeMonths, List.of(salary), goal).getFirst();

        assertThat(november.savingsTarget()).isEqualByComparingTo("2500.00");
        assertThat(november.leftover()).isEqualByComparingTo("2000.00");
        assertThat(november.freeToSpend()).isEqualByComparingTo("-500.00");
    }

    @Test
    void shouldSavePercentOfThatMonthsIncome() {
        Income thirteenth = income(IncomeFrequency.YEARLY, 12, "5000.00", NOV, null);
        SavingsGoal goal = goal(SavingsGoalMode.PERCENT, "10");

        List<PlanningMonth> months = PlanningCalculator.calculate(threeMonths, List.of(salary, thirteenth), goal);

        assertThat(months.get(0).savingsTarget()).isEqualByComparingTo("500.00");
        assertThat(months.get(1).savingsTarget()).isEqualByComparingTo("1000.00");
        assertThat(months.get(1).freeToSpend()).isEqualByComparingTo("6000.00");
    }

    @Test
    void shouldRoundPercentOnceWithBankersRounding() {
        Income odd = income(IncomeFrequency.MONTHLY, null, "1234.50", NOV, null);
        SavingsGoal goal = goal(SavingsGoalMode.PERCENT, "12.5");

        // 1234,50 x 12,5% = 154,3125 -> 154,31
        PlanningMonth november = PlanningCalculator.calculate(threeMonths, List.of(odd), goal).getFirst();

        assertThat(november.savingsTarget()).isEqualByComparingTo("154.31");
    }

    @Test
    void shouldSaveNothingFromZeroIncomeWithPercentGoal() {
        PlanningMonth november = PlanningCalculator.calculate(threeMonths, List.of(),
                goal(SavingsGoalMode.PERCENT, "20")).getFirst();

        assertThat(november.savingsTarget()).isEqualByComparingTo("0");
        assertThat(november.freeToSpend()).isEqualByComparingTo("-3000.00");
    }

    @Test
    void shouldRejectPercentAboveOneHundred() {
        assertThatThrownBy(() -> goal(SavingsGoalMode.PERCENT, "100.01"))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("A porcentagem vai até 100%.");
    }

    @Test
    void shouldRejectYearlyIncomeWithoutMonth() {
        assertThatThrownBy(() -> income(IncomeFrequency.YEARLY, null, "5000.00", NOV, null))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Renda anual precisa do mês em que entra.");
    }

    private static MonthlyCommitment commitment(YearMonth month, String total) {
        return new MonthlyCommitment(month, new BigDecimal(total), BigDecimal.ZERO, new BigDecimal(total));
    }

    private static Income income(IncomeFrequency frequency, Integer paymentMonth, String amount, YearMonth start,
            YearMonth end) {
        return new Income(USER, new IncomeRequest("Renda", new BigDecimal(amount), IncomeType.NET, frequency, paymentMonth,
                start, end, null, null));
    }

    private static SavingsGoal goal(SavingsGoalMode mode, String value) {
        return new SavingsGoal(USER, new SavingsGoalRequest(mode, new BigDecimal(value)));
    }
}
