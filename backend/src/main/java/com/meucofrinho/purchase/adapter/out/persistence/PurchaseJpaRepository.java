package com.meucofrinho.purchase.adapter.out.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface PurchaseJpaRepository extends JpaRepository<PurchaseJpaEntity, UUID> {

    Optional<PurchaseJpaEntity> findByIdAndUserId(UUID id, UUID userId);

    Optional<PurchaseJpaEntity> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);

    Page<PurchaseJpaEntity> findAllByUserId(UUID userId, Pageable pageable);

    Page<PurchaseJpaEntity> findAllByUserIdAndCardId(UUID userId, UUID cardId, Pageable pageable);

    List<PurchaseJpaEntity> findAllByUserIdAndCardIdOrderByPurchaseDate(UUID userId, UUID cardId);
}
