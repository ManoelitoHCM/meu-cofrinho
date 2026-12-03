package com.meucofrinho.card;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Ciclo de fatura de um cartão: dia de fechamento e dia de vencimento.
 * É a única fonte dessas regras; compras e faturas perguntam aqui.
 *
 * A fatura é identificada pelo mês em que fecha (statementMonth). Compras feitas antes do
 * fechamento entram na fatura do próprio mês; a partir do dia do fechamento, na do mês seguinte.
 * Em meses mais curtos que o dia configurado (ex.: dia 31 em fevereiro), vale o último dia.
 */
public record BillingCycle(int closingDay, int dueDay) {

    public BillingCycle {
        requireValidDay(closingDay, "Closing day");
        requireValidDay(dueDay, "Due day");
    }

    public YearMonth statementMonthFor(LocalDate date) {
        YearMonth month = YearMonth.from(date);
        return date.isBefore(closingDateOf(month)) ? month : month.plusMonths(1);
    }

    public LocalDate closingDateOf(YearMonth statementMonth) {
        return dayOf(statementMonth, closingDay);
    }

    /** Vencimento depois do fechamento no mesmo mês; se o dia for menor ou igual, no mês seguinte. */
    public LocalDate dueDateOf(YearMonth statementMonth) {
        YearMonth dueMonth = dueDay > closingDay ? statementMonth : statementMonth.plusMonths(1);
        return dayOf(dueMonth, dueDay);
    }

    private static LocalDate dayOf(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }

    private static void requireValidDay(int day, String name) {
        if (day < 1 || day > 31) {
            throw new IllegalArgumentException(name + " must be between 1 and 31");
        }
    }
}
