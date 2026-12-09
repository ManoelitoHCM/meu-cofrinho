package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

/**
 * API pública do módulo invoice para quem só precisa dos totais de cada mês (o planejamento).
 * Os números são os da projeção: quem compara as duas telas vê os mesmos valores.
 */
@Service
public class CommitmentQueries {

    /** Quanto já está comprometido num mês: faturas dos cartões mais contas pagas fora do cartão. */
    public record MonthlyCommitment(YearMonth month, BigDecimal cardsTotal, BigDecimal otherFixedExpenses,
            BigDecimal total) {
    }

    private final InvoiceService invoiceService;

    CommitmentQueries(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    /** Do mês atual em diante, um item por mês (mês sem gasto vem com zero). */
    public List<MonthlyCommitment> byMonth(UUID userId, int months) {
        return toCommitments(invoiceService.projection(userId, months));
    }

    /** O mesmo, a partir de qualquer mês: o saldo da conta continua do mês em que foi informado (D-233). */
    public List<MonthlyCommitment> byMonth(UUID userId, YearMonth from, int months) {
        return toCommitments(invoiceService.projection(userId, from, months));
    }

    private static List<MonthlyCommitment> toCommitments(ProjectionResponse projection) {
        return projection.months().stream()
                .map(month -> new MonthlyCommitment(YearMonth.parse(month.statementMonth()), month.cardsTotal(),
                        month.otherFixedExpenses(), month.total()))
                .toList();
    }
}
