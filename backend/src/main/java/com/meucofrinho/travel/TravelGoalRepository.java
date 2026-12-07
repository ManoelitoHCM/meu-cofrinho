package com.meucofrinho.travel;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/**
 * "Visível" = a meta é da pessoa, ou é do parceiro e está dividida com ela (D-190). O parceiro vem do
 * vínculo do casal; sem vínculo, partnerId é null e só as metas da própria pessoa aparecem.
 */
interface TravelGoalRepository extends JpaRepository<TravelGoal, UUID> {

    String VISIBLE = "(g.userId = :userId or (g.userId = :partnerId and g.sharedWith = :userId))";

    @Query("select g from TravelGoal g where " + VISIBLE)
    Page<TravelGoal> findAllVisible(UUID userId, UUID partnerId, Pageable pageable);

    @Query("select g from TravelGoal g where " + VISIBLE + " order by g.travelDate, g.name")
    List<TravelGoal> findAllVisible(UUID userId, UUID partnerId);

    @Query("select g from TravelGoal g where g.id = :id and " + VISIBLE)
    Optional<TravelGoal> findVisible(UUID id, UUID userId, UUID partnerId);

    List<TravelGoal> findAllByUserIdOrderByTravelDate(UUID userId);

    long countByUserId(UUID userId);
}
