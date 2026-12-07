package com.meucofrinho.card;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Não há findById sem userId de propósito: buscar só pelo id permitiria ler o cartão
 * de outra pessoa trocando o id na URL.
 */
interface CardRepository extends JpaRepository<Card, UUID> {

    Page<Card> findAllByUserId(UUID userId, Pageable pageable);

    Optional<Card> findByIdAndUserId(UUID id, UUID userId);

    List<Card> findAllByUserIdOrderByName(UUID userId);

    long countByUserId(UUID userId);
}
