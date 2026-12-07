package com.meucofrinho.planning;

import java.math.BigDecimal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** value: reais por mês (AMOUNT) ou porcentagem da renda, de 0,01 a 100 (PERCENT). */
public record SavingsGoalRequest(
        @NotNull SavingsGoalMode mode,
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal value) {
}
