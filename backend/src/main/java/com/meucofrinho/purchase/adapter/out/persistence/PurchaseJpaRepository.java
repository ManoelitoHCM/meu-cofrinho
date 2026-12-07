package com.meucofrinho.purchase.adapter.out.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface PurchaseJpaRepository extends JpaRepository<PurchaseJpaEntity, UUID> {

    Optional<PurchaseJpaEntity> findByIdAndUserId(UUID id, UUID userId);

    Optional<PurchaseJpaEntity> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);

    long countByUserId(UUID userId);

    /** Cada filtro null (ou false) é ignorado. A ordenação vem no Pageable. */
    @Query("""
            select p from PurchaseJpaEntity p
            where p.userId = :userId
              and (:cardId is null or p.cardId = :cardId)
              and (:categoryId is null or p.categoryId = :categoryId)
              and (:withoutCategory = false or p.categoryId is null)
            """)
    Page<PurchaseJpaEntity> search(@Param("userId") UUID userId, @Param("cardId") UUID cardId,
            @Param("categoryId") UUID categoryId, @Param("withoutCategory") boolean withoutCategory,
            Pageable pageable);

    List<PurchaseJpaEntity> findAllByUserIdAndCardIdOrderByPurchaseDate(UUID userId, UUID cardId);

    List<PurchaseJpaEntity> findAllByUserIdOrderByPurchaseDate(UUID userId);
}
