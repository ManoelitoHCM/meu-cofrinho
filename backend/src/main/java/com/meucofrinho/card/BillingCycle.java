package com.meucofrinho.card;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Ciclo de fatura de um cartão: dia do vencimento e quantos dias antes dele a fatura fecha.
 * É a única fonte dessas regras; compras e faturas perguntam aqui.
 *
 * É assim que os bancos fazem: o vencimento é um dia fixo, escolhido pelo cliente, e o fechamento
 * acontece N dias corridos antes (7 no Nubank, no Santander e no C6; 8 no Itaú; 10 em outros).
 * Por isso o dia do fechamento muda com o tamanho do mês: vencimento dia 5 e 7 dias antes fecha
 * em 29/03 (para 05/04), em 28/04 (para 05/05) e em 26/02 (para 05/03).
 *
 * A fatura é identificada pelo mês em que fecha (statementMonth). Compras feitas antes do
 * fechamento entram na fatura do próprio mês; a partir do dia do fechamento, na do mês seguinte.
 * Vencimento num dia que o mês não tem (ex.: dia 31 em fevereiro) cai no último dia do mês.
 */
public record BillingCycle(int dueDay, int closingDaysBeforeDue) {

    /** Os bancos usam de 5 a 10 dias; 15 dá folga sem deixar o ciclo sem sentido. */
    public static final int MAX_CLOSING_DAYS_BEFORE_DUE = 15;

    public BillingCycle {
        if (dueDay < 1 || dueDay > 31) {
            throw new IllegalArgumentException("Due day must be between 1 and 31");
        }
        if (closingDaysBeforeDue < 1 || closingDaysBeforeDue > MAX_CLOSING_DAYS_BEFORE_DUE) {
            throw new IllegalArgumentException(
                    "Closing days before due must be between 1 and " + MAX_CLOSING_DAYS_BEFORE_DUE);
        }
    }

    public YearMonth statementMonthFor(LocalDate date) {
        YearMonth month = YearMonth.from(date);
        return date.isBefore(closingDateOf(month)) ? month : month.plusMonths(1);
    }

    /**
     * O fechamento que cai no mês: N dias antes do vencimento do próprio mês ou, se essa data
     * cair no mês anterior (vencimento no começo do mês), N dias antes do vencimento do mês seguinte.
     * Os dois candidatos ficam um mês inteiro de distância, então sempre exatamente um cai no mês.
     */
    public LocalDate closingDateOf(YearMonth statementMonth) {
        LocalDate closing = dueDateIn(statementMonth).minusDays(closingDaysBeforeDue);
        if (YearMonth.from(closing).equals(statementMonth)) {
            return closing;
        }
        return dueDateIn(statementMonth.plusMonths(1)).minusDays(closingDaysBeforeDue);
    }

    public LocalDate dueDateOf(YearMonth statementMonth) {
        return closingDateOf(statementMonth).plusDays(closingDaysBeforeDue);
    }

    private LocalDate dueDateIn(YearMonth month) {
        return month.atDay(Math.min(dueDay, month.lengthOfMonth()));
    }
}
