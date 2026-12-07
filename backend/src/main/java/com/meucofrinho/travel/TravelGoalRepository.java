package com.meucofrinho.travel;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface TravelGoalRepository extends JpaRepository<TravelGoal, UUID> {

    Page<TravelGoal> findAllByUserId(UUID userId, Pageable pageable);

    List<TravelGoal> findAllByUserIdOrderByTravelDate(UUID userId);

    Optional<TravelGoal> findByIdAndUserId(UUID id, UUID userId);

    long countByUserId(UUID userId);
}
