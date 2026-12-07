package com.meucofrinho.planning;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/** A chave é o id do usuário: findById(userId) já isola cada pessoa. */
interface SavingsGoalRepository extends JpaRepository<SavingsGoal, UUID> {
}
