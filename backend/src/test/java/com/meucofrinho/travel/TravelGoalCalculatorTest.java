package com.meucofrinho.travel;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

import com.meucofrinho.shared.MoneyUtils;

class TravelGoalCalculatorTest {

    /** "Hoje" fixo: 7 de dezembro de 2026. */
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 7);
    private static final BigDecimal TARGET = MoneyUtils.of("12000.00");
    private static final LocalDate JULY = LocalDate.of(2027, 7, 15);

    @Test
    void shouldSplitWhatIsMissingByTheMonthsBeforeTheTrip() {
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("0", "0"), TODAY, false);

        // Dezembro a junho: 7 meses. 12000 / 7 = 1714,2857...
        assertThat(progress.monthsLeft()).isEqualTo(7);
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("1714.29");
        assertThat(progress.remaining()).isEqualByComparingTo("12000.00");
        assertThat(progress.status()).isEqualTo(TravelGoalStatus.ACTIVE);
    }

    @Test
    void shouldRoundTheMonthlyAmountUp() {
        var progress = TravelGoalCalculator.progress(MoneyUtils.of("100.00"), LocalDate.of(2027, 3, 1),
                totals("0", "0"), TODAY, false);

        // 100 / 3 = 33,333...: para cima, as 3 parcelas cobrem a meta.
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("33.34");
    }

    @Test
    void shouldDiscountWhatWasSavedBeforeThisMonth() {
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("2000.00", "0"), TODAY, false);

        assertThat(progress.monthlyAmount()).isEqualByComparingTo("1428.58");
        assertThat(progress.remaining()).isEqualByComparingTo("10000.00");
    }

    @Test
    void shouldKeepThisMonthsAmountAfterADepositInThisMonth() {
        // 2000 de antes + 500 guardados neste mês: a parcela de dezembro continua a mesma.
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("2500.00", "500.00"), TODAY, false);

        assertThat(progress.monthlyAmount()).isEqualByComparingTo("1428.58");
        assertThat(progress.savedThisMonth()).isEqualByComparingTo("500.00");
        assertThat(progress.remaining()).isEqualByComparingTo("9500.00");
    }

    @Test
    void shouldAskForEverythingNowWhenTheTripIsThisMonth() {
        var progress = TravelGoalCalculator.progress(TARGET, LocalDate.of(2026, 12, 20), totals("9000.00", "0"),
                TODAY, false);

        assertThat(progress.monthsLeft()).isZero();
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("3000.00");
        assertThat(progress.status()).isEqualTo(TravelGoalStatus.ACTIVE);
    }

    @Test
    void shouldCountOneMonthWhenTheTripIsNextMonth() {
        var progress = TravelGoalCalculator.progress(TARGET, LocalDate.of(2027, 1, 2), totals("0", "0"), TODAY, false);

        assertThat(progress.monthsLeft()).isEqualTo(1);
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("12000.00");
    }

    @Test
    void shouldBeReachedWhenSavedCoversTheTarget() {
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("12500.00", "0"), TODAY, false);

        assertThat(progress.status()).isEqualTo(TravelGoalStatus.REACHED);
        assertThat(progress.remaining()).isEqualByComparingTo("0");
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("0");
    }

    @Test
    void shouldExpireWhenTheTripPassedWithoutTheFullAmount() {
        var progress = TravelGoalCalculator.progress(TARGET, LocalDate.of(2026, 12, 1), totals("3000.00", "0"),
                TODAY, false);

        assertThat(progress.status()).isEqualTo(TravelGoalStatus.EXPIRED);
        assertThat(progress.monthlyAmount()).isEqualByComparingTo("0");
        assertThat(progress.remaining()).isEqualByComparingTo("9000.00");
    }

    @Test
    void shouldStillBeActiveOnTheDayOfTheTrip() {
        var progress = TravelGoalCalculator.progress(TARGET, TODAY, totals("0", "0"), TODAY, false);

        assertThat(progress.status()).isEqualTo(TravelGoalStatus.ACTIVE);
    }

    @Test
    void shouldSaveUntilTheMonthBeforeTheTrip() {
        assertThat(TravelGoalCalculator.lastSavingMonth(JULY, TODAY)).isEqualTo(YearMonth.of(2027, 6));
        // Viagem no mês que vem: só este mês. Viagem neste mês: este mês, com tudo o que falta.
        assertThat(TravelGoalCalculator.lastSavingMonth(LocalDate.of(2027, 1, 10), TODAY))
                .isEqualTo(YearMonth.of(2026, 12));
        assertThat(TravelGoalCalculator.lastSavingMonth(LocalDate.of(2026, 12, 20), TODAY))
                .isEqualTo(YearMonth.of(2026, 12));
    }

    @Test
    void shouldSplitTheMonthlyAmountInHalfWhenShared() {
        // 12000 / 7 = 1714,29; metade = 857,145 -> 857,15 (para cima: as duas metades cobrem a parcela).
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("0", "0"), TODAY, true);

        assertThat(progress.monthlyAmount()).isEqualByComparingTo("1714.29");
        assertThat(progress.myMonthlyAmount()).isEqualByComparingTo("857.15");
    }

    @Test
    void shouldAskNothingFromEachOneWhenTheSharedGoalIsReached() {
        var progress = TravelGoalCalculator.progress(TARGET, JULY, totals("12000.00", "0"), TODAY, true);

        assertThat(progress.myMonthlyAmount()).isEqualByComparingTo("0");
    }

    private static DepositTotals totals(String saved, String savedThisMonth) {
        return new DepositTotals(null, new BigDecimal(saved), new BigDecimal(savedThisMonth), null, null);
    }
}
