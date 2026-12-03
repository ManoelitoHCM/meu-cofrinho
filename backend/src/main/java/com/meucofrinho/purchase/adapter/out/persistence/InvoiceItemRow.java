package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record InvoiceItemRow(
        UUID purchaseId,
        String description,
        UUID categoryId,
        LocalDate purchaseDate,
        int installmentNumber,
        int installmentCount,
        BigDecimal amount) {
}
