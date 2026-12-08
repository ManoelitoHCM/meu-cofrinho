package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.DateBounds;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Valor separado para uma meta, e quem o guardou (na meta do casal, cada um registra o seu, D-190).
 * Guarda só o id da meta, sem @ManyToOne: o aporte nunca é lido sem antes conferir que a pessoa
 * pode ver a meta (TravelGoalService.visibleGoal).
 */
@Entity
@Table(name = "travel_deposits")
class TravelDeposit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID goalId;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private LocalDate depositDate;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected TravelDeposit() {
    }

    TravelDeposit(UUID goalId, UUID userId, TravelDepositRequest request, LocalDate today) {
        DateBounds.requireValid(request.depositDate(), "Data do aporte inválida.");
        if (request.depositDate().isAfter(today)) {
            throw new BusinessRuleException("O aporte não pode ter data futura.");
        }
        this.goalId = goalId;
        this.userId = userId;
        this.amount = MoneyUtils.normalize(request.amount());
        this.depositDate = request.depositDate();
    }

    UUID getId() {
        return id;
    }

    UUID getGoalId() {
        return goalId;
    }

    UUID getUserId() {
        return userId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    LocalDate getDepositDate() {
        return depositDate;
    }
}
