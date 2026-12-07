package com.meucofrinho.purchase.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.meucofrinho.purchase.domain.Purchase;

/**
 * Porta de saída: o que a aplicação precisa do banco, descrito em termos do domínio.
 * Quem implementa é o adaptador de persistência (JPA); a aplicação não sabe que existe JPA.
 *
 * Concessão consciente: Page e Pageable vêm do Spring Data. Criar tipos próprios de
 * paginação só para não importá-los custaria mais do que protege.
 */
public interface PurchaseRepository {

    Purchase save(Purchase purchase);

    Optional<Purchase> findByIdAndUserId(UUID id, UUID userId);

    Optional<Purchase> findByIdempotencyKey(UUID userId, String idempotencyKey);

    long countByUser(UUID userId);

    /** Todas as compras de um cartão, sem paginação (para recalcular as parcelas). */
    List<Purchase> findAllByCard(UUID userId, UUID cardId);

    /** Todas as compras do usuário, da mais antiga para a mais nova (cópia dos dados, D-183). */
    List<Purchase> findAllByUser(UUID userId);

    /** Compras do usuário que passam no filtro, na ordem do Pageable. */
    Page<Purchase> findAll(UUID userId, PurchaseFilter filter, Pageable pageable);

    void delete(Purchase purchase);
}
