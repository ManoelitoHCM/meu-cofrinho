package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Uma fatura de um cartão. budget vem null se o cartão não tem teto.
 * limit mostra o limite de hoje: o comprometido soma a fatura aberta e as futuras.
 */
record InvoiceResponse(
        UUID cardId,
        String cardName,
        String statementMonth,
        InvoiceStatus status,
        LocalDate closingDate,
        LocalDate dueDate,
        BigDecimal total,
        BudgetStatus budget,
        LimitStatus limit,
        List<Item> items) {

    record LimitStatus(BigDecimal creditLimit, BigDecimal used, BigDecimal available) {
    }

    record Item(
            UUID purchaseId,
            String description,
            UUID categoryId,
            LocalDate purchaseDate,
            int installmentNumber,
            int installmentCount,
            BigDecimal amount) {
    }
}
