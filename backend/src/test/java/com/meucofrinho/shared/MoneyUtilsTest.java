package com.meucofrinho.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

/** Teste unitário puro: sem Spring, roda em milissegundos. */
class MoneyUtilsTest {

    @Test
    void shouldAlwaysHaveTwoDecimalPlaces() {
        assertThat(MoneyUtils.of("10")).isEqualByComparingTo("10.00");
        assertThat(MoneyUtils.of("10").scale()).isEqualTo(2);
    }

    @Test
    void shouldRoundHalfToEven() {
        assertThat(MoneyUtils.of("0.125")).isEqualByComparingTo("0.12");
        assertThat(MoneyUtils.of("0.135")).isEqualByComparingTo("0.14");
    }

    @Test
    void shouldNotHaveDoublePrecisionError() {
        BigDecimal sum = MoneyUtils.of("0.1").add(MoneyUtils.of("0.2"));
        assertThat(sum).isEqualByComparingTo("0.30");
    }

    @Test
    void shouldRejectNull() {
        assertThatThrownBy(() -> MoneyUtils.normalize(null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void shouldDetectPositiveValues() {
        assertThat(MoneyUtils.isPositive(MoneyUtils.of("0.01"))).isTrue();
        assertThat(MoneyUtils.isPositive(BigDecimal.ZERO)).isFalse();
        assertThat(MoneyUtils.isPositive(null)).isFalse();
    }
}
