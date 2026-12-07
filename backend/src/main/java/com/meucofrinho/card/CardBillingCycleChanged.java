package com.meucofrinho.card;

import java.util.UUID;

/**
 * Evento publicado quando o vencimento ou o fechamento de um cartão mudam.
 * Quem guarda dados que dependem do ciclo (as parcelas das compras) escuta e recalcula.
 */
public record CardBillingCycleChanged(UUID userId, UUID cardId, BillingCycle billingCycle) {
}
