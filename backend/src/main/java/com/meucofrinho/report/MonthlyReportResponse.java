package com.meucofrinho.report;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Fechamento de um mês (D-202). Os totais são os da projeção: as faturas que fecham no mês mais as
 * contas pagas fora do cartão. previousTotal é o mesmo número do mês anterior; saved, o que a pessoa
 * guardou nas metas de viagem no mês; nextMonth, o que já está comprometido no mês seguinte.
 */
record MonthlyReportResponse(
        String month,
        BigDecimal total,
        BigDecimal previousTotal,
        BigDecimal cardsTotal,
        BigDecimal otherFixedExpenses,
        List<ReportCard> cards,
        List<ReportCategory> categories,
        BigDecimal saved,
        ReportNextMonth nextMonth) {

    /** A fatura do cartão que fechou no mês; budget é o teto (null sem teto). */
    record ReportCard(UUID cardId, String cardName, BigDecimal total, @Schema(nullable = true) BigDecimal budget,
            boolean overBudget) {
    }

    /** Categoria do mês comparada com o anterior. categoryId null é "Sem categoria". */
    record ReportCategory(@Schema(nullable = true) UUID categoryId, String categoryName, BigDecimal total,
            BigDecimal previousTotal) {
    }

    record ReportNextMonth(String month, BigDecimal total) {
    }
}
