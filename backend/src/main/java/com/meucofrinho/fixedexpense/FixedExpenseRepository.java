package com.meucofrinho.fixedexpense;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface FixedExpenseRepository extends JpaRepository<FixedExpense, UUID> {

    Page<FixedExpense> findAllByUserId(UUID userId, Pageable pageable);

    List<FixedExpense> findAllByUserId(UUID userId);

    Optional<FixedExpense> findByIdAndUserId(UUID id, UUID userId);

    long countByUserId(UUID userId);
}
