package com.meucofrinho.purchase.adapter.in.card;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.meucofrinho.card.CardBillingCycleChanged;
import com.meucofrinho.purchase.application.PurchaseService;

/**
 * Adaptador de entrada: eventos do módulo de cartões viram chamadas à aplicação de compras.
 *
 * @EventListener (e não @ApplicationModuleListener) de propósito: roda na mesma transação da
 * edição do cartão. Se o recálculo falhar, a mudança do cartão também volta.
 */
@Component
class CardEventsListener {

    private final PurchaseService purchaseService;

    CardEventsListener(PurchaseService purchaseService) {
        this.purchaseService = purchaseService;
    }

    @EventListener
    void on(CardBillingCycleChanged event) {
        purchaseService.recalculateInstallments(event.userId(), event.cardId(), event.billingCycle());
    }
}
