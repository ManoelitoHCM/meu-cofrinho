package com.meucofrinho.purchase.domain;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Ciclo de fatura de um cartão, definido pelo dia de fechamento.
 *
 * A fatura é identificada pelo mês em que fecha (statementMonth). Compras feitas antes do
 * fechamento entram na fatura do próprio mês; a partir do dia do fechamento, na do mês seguinte.
 * Em meses mais curtos que o dia de fechamento (ex.: dia 31 em fevereiro), fecha no último dia.
 */
public record BillingCycle(int closingDay) {

    public BillingCycle {
        if (closingDay < 1 || closingDay > 31) {
            throw new IllegalArgumentException("Closing day must be between 1 and 31");
        }
    }

    public YearMonth statementMonthFor(LocalDate purchaseDate) {
        YearMonth month = YearMonth.from(purchaseDate);
        LocalDate closingDate = closingDateOf(month);
        return purchaseDate.isBefore(closingDate) ? month : month.plusMonths(1);
    }

    public LocalDate closingDateOf(YearMonth month) {
        return month.atDay(Math.min(closingDay, month.lengthOfMonth()));
    }
}
