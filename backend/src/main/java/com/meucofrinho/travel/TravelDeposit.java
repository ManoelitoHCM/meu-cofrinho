package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Valor separado para uma meta. Guarda só o id da meta, sem @ManyToOne: o aporte nunca é
 * lido sem antes conferir que a meta é do usuário (TravelGoalService.getGoal).
 */
@Entity
@Table(name = "travel_deposits")
class TravelDeposit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID goalId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private LocalDate depositDate;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected TravelDeposit() {
    }

    TravelDeposit(UUID goalId, TravelDepositRequest request, LocalDate today) {
        if (request.depositDate().isAfter(today)) {
            throw new BusinessRuleException("O aporte não pode ter data futura.");
        }
        this.goalId = goalId;
        this.amount = MoneyUtils.normalize(request.amount());
        this.depositDate = request.depositDate();
    }

    UUID getId() {
        return id;
    }

    UUID getGoalId() {
        return goalId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    LocalDate getDepositDate() {
        return depositDate;
    }
}
