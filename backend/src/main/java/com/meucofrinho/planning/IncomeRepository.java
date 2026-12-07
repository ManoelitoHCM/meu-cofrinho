package com.meucofrinho.planning;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface IncomeRepository extends JpaRepository<Income, UUID> {

    Page<Income> findAllByUserId(UUID userId, Pageable pageable);

    List<Income> findAllByUserId(UUID userId);

    Optional<Income> findByIdAndUserId(UUID id, UUID userId);

    long countByUserId(UUID userId);
}
