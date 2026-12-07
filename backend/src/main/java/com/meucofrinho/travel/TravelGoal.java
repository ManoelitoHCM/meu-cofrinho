package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Uma viagem com valor a juntar e data (D-164). O quanto já foi guardado vem dos aportes. */
@Entity
@Table(name = "travel_goals")
class TravelGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal targetAmount;

    @Column(nullable = false)
    private LocalDate travelDate;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected TravelGoal() {
    }

    TravelGoal(UUID userId, TravelGoalRequest request, LocalDate today) {
        if (request.travelDate().isBefore(today)) {
            throw new BusinessRuleException("A data da viagem já passou.");
        }
        this.userId = userId;
        apply(request);
    }

    /**
     * Na edição, a data só é conferida se mudou: renomear uma meta de uma viagem que já
     * aconteceu continua permitido.
     */
    void update(TravelGoalRequest request, LocalDate today) {
        if (!request.travelDate().equals(travelDate) && request.travelDate().isBefore(today)) {
            throw new BusinessRuleException("A data da viagem já passou.");
        }
        apply(request);
    }

    private void apply(TravelGoalRequest request) {
        this.name = request.name().trim();
        this.targetAmount = MoneyUtils.normalize(request.targetAmount());
        this.travelDate = request.travelDate();
    }

    UUID getId() {
        return id;
    }

    String getName() {
        return name;
    }

    BigDecimal getTargetAmount() {
        return targetAmount;
    }

    LocalDate getTravelDate() {
        return travelDate;
    }
}
