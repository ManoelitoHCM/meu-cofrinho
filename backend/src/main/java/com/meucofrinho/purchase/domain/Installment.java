package com.meucofrinho.purchase.domain;

import java.math.BigDecimal;
import java.time.YearMonth;

/** Uma parcela: número (1, 2, 3...), valor e mês da fatura em que cai. */
public record Installment(int number, BigDecimal amount, YearMonth statementMonth) {
}
