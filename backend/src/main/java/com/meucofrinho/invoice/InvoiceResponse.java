package com.meucofrinho.invoice;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Uma fatura de um cartão. budget vem null se o cartão não tem teto.
 * limit mostra o limite de hoje: o comprometido soma as parcelas da fatura aberta e das futuras.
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

    enum ItemType {
        PURCHASE,
        FIXED_EXPENSE
    }

    /**
     * sourceId é o id da compra ou da conta fixa, conforme o type.
     * installmentNumber e installmentCount vêm null nas contas fixas.
     */
    record Item(
            ItemType type,
            UUID sourceId,
            String description,
            UUID categoryId,
            LocalDate date,
            Integer installmentNumber,
            Integer installmentCount,
            BigDecimal amount) {
    }
}
