package com.meucofrinho.couple;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.meucofrinho.shared.MoneyUtils;

class SettlementCalculatorTest {

    /** FIRST tem o menor id: é por ele que a conta começa. */
    private static final UUID FIRST = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID SECOND = UUID.fromString("00000000-0000-0000-0000-000000000002");

    @Test
    void shouldSplitInHalfAndMirrorTheBalance() {
        // Pagaram 300 e 100: cada um deve 200. Quem pagou 300 tem 100 a receber.
        var first = SettlementCalculator.split(FIRST, money("300"), SECOND, money("100"), SettlementCalculator.HALF);
        var second = SettlementCalculator.split(SECOND, money("100"), FIRST, money("300"), SettlementCalculator.HALF);

        assertThat(first.myPart()).isEqualByComparingTo("200.00");
        assertThat(first.balance()).isEqualByComparingTo("100.00");
        assertThat(second.balance()).isEqualByComparingTo("-100.00");
        assertThat(second.myPart()).isEqualByComparingTo(first.partnerPart());
    }

    @Test
    void shouldKeepTheOddCentWithTheSecondPerson() {
        // 100,01 / 2 = 50,005 -> 50,00 (HALF_EVEN) para o primeiro; o segundo fica com 50,01. Somam o total.
        var first = SettlementCalculator.split(FIRST, money("100.01"), SECOND, money("0"), SettlementCalculator.HALF);
        var second = SettlementCalculator.split(SECOND, money("0"), FIRST, money("100.01"), SettlementCalculator.HALF);

        assertThat(first.myPart()).isEqualByComparingTo("50.00");
        assertThat(first.partnerPart()).isEqualByComparingTo("50.01");
        assertThat(second.myPart()).isEqualByComparingTo("50.01");
        assertThat(first.balance().add(second.balance())).isEqualByComparingTo("0");
    }

    @Test
    void shouldGiveTheSameShareFromBothSides() {
        // 1000 e 2000: um terço e dois terços, sem centavo perdido entre os dois lados.
        var firstShare = SettlementCalculator.incomeShare(FIRST, money("1000"), SECOND, money("2000")).orElseThrow();
        var secondShare = SettlementCalculator.incomeShare(SECOND, money("2000"), FIRST, money("1000")).orElseThrow();

        assertThat(firstShare).isEqualByComparingTo("0.3333");
        assertThat(secondShare).isEqualByComparingTo("0.6667");
        assertThat(firstShare.add(secondShare)).isEqualByComparingTo("1");
    }

    @Test
    void shouldSplitByIncome() {
        // Rendas de 6000 e 4000 (60% e 40%) e 1000 pagos só pelo segundo: o primeiro deve 600.
        var share = SettlementCalculator.incomeShare(FIRST, money("6000"), SECOND, money("4000")).orElseThrow();
        var first = SettlementCalculator.split(FIRST, money("0"), SECOND, money("1000"), share);

        assertThat(SettlementCalculator.percent(share)).isEqualByComparingTo("60.00");
        assertThat(first.myPart()).isEqualByComparingTo("600.00");
        assertThat(first.partnerPart()).isEqualByComparingTo("400.00");
        assertThat(first.balance()).isEqualByComparingTo("-600.00");
    }

    @Test
    void shouldNotSplitByIncomeWhenSomeoneHasNoIncome() {
        assertThat(SettlementCalculator.incomeShare(FIRST, money("6000"), SECOND, money("0"))).isEmpty();
        assertThat(SettlementCalculator.incomeShare(FIRST, money("0"), SECOND, money("4000"))).isEmpty();
    }

    private static BigDecimal money(String value) {
        return MoneyUtils.of(value);
    }
}
