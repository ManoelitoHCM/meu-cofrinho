package com.meucofrinho.purchase.application;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.meucofrinho.card.BillingCycle;
import com.meucofrinho.purchase.domain.Purchase;
import com.meucofrinho.purchase.domain.PurchaseDetails;
import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.ResourceNotFoundException;
import com.meucofrinho.shared.UsageLimits;

/**
 * Casos de uso de compras. Orquestra: busca o que precisa pelas portas, delega as regras
 * ao domínio e grava. Não contém regra de negócio própria.
 */
@Service
public class PurchaseService {

    private final PurchaseRepository purchaseRepository;
    private final CardGateway cardGateway;
    private final CategoryGateway categoryGateway;

    public PurchaseService(PurchaseRepository purchaseRepository, CardGateway cardGateway,
            CategoryGateway categoryGateway) {
        this.purchaseRepository = purchaseRepository;
        this.cardGateway = cardGateway;
        this.categoryGateway = categoryGateway;
    }

    /**
     * Com Idempotency-Key, repetir a mesma requisição (ex.: o app reenviou porque a rede caiu)
     * devolve a compra já criada em vez de duplicá-la.
     */
    @Transactional
    public Purchase create(UUID userId, PurchaseDetails details, String idempotencyKey) {
        if (idempotencyKey != null) {
            Optional<Purchase> existing = purchaseRepository.findByIdempotencyKey(userId, idempotencyKey);
            if (existing.isPresent()) {
                return existing.get();
            }
        }

        UsageLimits.check(purchaseRepository.countByUser(userId), UsageLimits.PURCHASES, "compras por conta");
        BillingCycle cycle = loadBillingCycle(userId, details);
        return purchaseRepository.save(Purchase.create(userId, details, cycle, idempotencyKey));
    }

    @Transactional(readOnly = true)
    public Purchase getById(UUID userId, UUID purchaseId) {
        return purchaseRepository.findByIdAndUserId(purchaseId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Compra não encontrada."));
    }

    @Transactional(readOnly = true)
    public Page<Purchase> list(UUID userId, PurchaseFilter filter, Pageable pageable) {
        return purchaseRepository.findAll(userId, filter, pageable);
    }

    /** Tudo o que a cópia dos dados precisa: as compras e os nomes dos cartões e das categorias (D-183). */
    @Transactional(readOnly = true)
    public PurchaseExport export(UUID userId) {
        return new PurchaseExport(purchaseRepository.findAllByUser(userId),
                cardGateway.namesById(userId), categoryGateway.namesById(userId));
    }

    public record PurchaseExport(List<Purchase> purchases, Map<UUID, String> cardNames,
            Map<UUID, String> categoryNames) {
    }

    @Transactional
    public Purchase update(UUID userId, UUID purchaseId, PurchaseDetails details) {
        Purchase purchase = getById(userId, purchaseId);
        purchase.update(details, loadBillingCycle(userId, details));
        return purchaseRepository.save(purchase);
    }

    /**
     * Chamado quando o vencimento ou o fechamento do cartão mudam: todas as compras do cartão,
     * inclusive as de faturas passadas, passam a seguir o ciclo novo.
     */
    @Transactional
    public void recalculateInstallments(UUID userId, UUID cardId, BillingCycle cycle) {
        for (Purchase purchase : purchaseRepository.findAllByCard(userId, cardId)) {
            purchase.recalculateInstallments(cycle);
            purchaseRepository.save(purchase);
        }
    }

    @Transactional
    public void delete(UUID userId, UUID purchaseId) {
        purchaseRepository.delete(getById(userId, purchaseId));
    }

    /** Cartão e categoria vêm no corpo, então inexistente é 422 (dado inválido), não 404. */
    private BillingCycle loadBillingCycle(UUID userId, PurchaseDetails details) {
        if (details.categoryId() != null && !categoryGateway.exists(userId, details.categoryId())) {
            throw new BusinessRuleException("Categoria não encontrada.");
        }
        return cardGateway.findBillingCycle(userId, details.cardId())
                .orElseThrow(() -> new BusinessRuleException("Cartão não encontrado."));
    }
}
