package com.meucofrinho.card;

import java.math.BigDecimal;
import java.util.UUID;
import io.swagger.v3.oas.annotations.media.Schema;

public record CardResponse(
        UUID id,
        String name,
        CardBrand brand,
        BigDecimal creditLimit,
        @Schema(nullable = true) BigDecimal monthlyBudget,
        int dueDay,
        int closingDaysBeforeDue) {

    static CardResponse from(Card card) {
        return new CardResponse(
                card.getId(),
                card.getName(),
                card.getBrand(),
                card.getCreditLimit(),
                card.getMonthlyBudget(),
                card.getDueDay(),
                card.getClosingDaysBeforeDue());
    }
}
