package com.meucofrinho.purchase.adapter.out.card;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.card.CardService;
import com.meucofrinho.purchase.application.CardGateway;
import com.meucofrinho.purchase.domain.BillingCycle;

/** Traduz o módulo card para a linguagem do módulo purchase. */
@Component
class CardGatewayAdapter implements CardGateway {

    private final CardService cardService;

    CardGatewayAdapter(CardService cardService) {
        this.cardService = cardService;
    }

    @Override
    public Optional<BillingCycle> findBillingCycle(UUID userId, UUID cardId) {
        return cardService.findById(userId, cardId)
                .map(card -> new BillingCycle(card.getClosingDay()));
    }
}
