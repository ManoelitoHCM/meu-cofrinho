package com.meucofrinho.planning;

import java.math.BigDecimal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

/** amount: o saldo da conta no começo do mês atual. Pode ser zero ou negativo (cheque especial). */
public record OpeningBalanceRequest(@NotNull @Digits(integer = 10, fraction = 2) BigDecimal amount) {
}
