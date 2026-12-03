package com.meucofrinho.purchase.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class InstallmentCalculatorTest {

    @Test
    void shouldPutRemainderOnLastInstallment() {
        assertThat(InstallmentCalculator.split(new BigDecimal("100.00"), 3))
                .containsExactly(new BigDecimal("33.33"), new BigDecimal("33.33"), new BigDecimal("33.34"));
    }

    @Test
    void shouldSplitEvenlyWhenThereIsNoRemainder() {
        assertThat(InstallmentCalculator.split(new BigDecimal("300.00"), 3))
                .containsOnly(new BigDecimal("100.00"));
    }

    @Test
    void shouldKeepSingleInstallmentEqualToTotal() {
        assertThat(InstallmentCalculator.split(new BigDecimal("59.90"), 1))
                .containsExactly(new BigDecimal("59.90"));
    }

    /** A propriedade que importa: a soma das parcelas é sempre exatamente o total. */
    @ParameterizedTest
    @CsvSource({"100.00, 3", "0.10, 3", "1999.99, 12", "0.24, 24", "12345.67, 7"})
    void shouldAlwaysSumToTotal(String total, int count) {
        List<BigDecimal> parts = InstallmentCalculator.split(new BigDecimal(total), count);

        assertThat(parts).hasSize(count);
        assertThat(parts.stream().reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo(total);
        assertThat(parts).allSatisfy(part -> assertThat(part.scale()).isEqualTo(2));
    }
}
