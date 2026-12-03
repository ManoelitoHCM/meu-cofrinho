package com.meucofrinho.purchase;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

/**
 * API pública de leitura do módulo purchase, usada pela fatura e pela projeção.
 * Por estar no pacote raiz, o Spring Modulith a trata como contrato do módulo; o resto
 * (domínio, adaptadores, entidades JPA) continua interno.
 */
public interface InstallmentQueries {

    /** Soma das parcelas por cartão e mês de fatura, entre from e to (inclusive). */
    List<MonthlyCardTotal> totalsByCardAndMonth(UUID userId, YearMonth from, YearMonth to);

    /** Parcelas que caem numa fatura específica de um cartão, em ordem de data da compra. */
    List<InvoiceItem> itemsOf(UUID userId, UUID cardId, YearMonth statementMonth);

    /** Soma das parcelas de um cartão a partir de um mês: é o quanto do limite está comprometido. */
    BigDecimal openAmountFrom(UUID userId, UUID cardId, YearMonth statementMonth);

    record MonthlyCardTotal(UUID cardId, YearMonth statementMonth, BigDecimal total) {
    }

    record InvoiceItem(
            UUID purchaseId,
            String description,
            UUID categoryId,
            LocalDate purchaseDate,
            int installmentNumber,
            int installmentCount,
            BigDecimal amount) {
    }
}
