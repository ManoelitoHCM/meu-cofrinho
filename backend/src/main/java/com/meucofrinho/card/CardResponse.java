package com.meucofrinho.card;

import java.math.BigDecimal;
import java.util.UUID;

public record CardResponse(
        UUID id,
        String name,
        CardBrand brand,
        BigDecimal creditLimit,
        BigDecimal monthlyBudget,
        int closingDay,
        int dueDay) {

    static CardResponse from(Card card) {
        return new CardResponse(
                card.getId(),
                card.getName(),
                card.getBrand(),
                card.getCreditLimit(),
                card.getMonthlyBudget(),
                card.getClosingDay(),
                card.getDueDay());
    }
}
