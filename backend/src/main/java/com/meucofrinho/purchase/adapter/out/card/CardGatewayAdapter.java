package com.meucofrinho.purchase.adapter.out.card;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.card.Card;
import com.meucofrinho.card.CardService;
import com.meucofrinho.purchase.application.CardGateway;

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
                .map(Card::billingCycle);
    }

    @Override
    public Map<UUID, String> namesById(UUID userId) {
        return cardService.namesById(userId);
    }
}
