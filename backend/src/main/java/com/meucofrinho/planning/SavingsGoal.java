package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.UpdateTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Quanto a pessoa quer guardar por mês: um valor fixo ou uma porcentagem da renda (D-161).
 * Uma meta por pessoa, então a chave é o próprio id do usuário.
 */
@Entity
@Table(name = "savings_goals")
class SavingsGoal {

    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");

    @Id
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SavingsGoalMode mode;

    @Column(name = "goal_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal value;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected SavingsGoal() {
    }

    SavingsGoal(UUID userId, SavingsGoalRequest request) {
        this.userId = userId;
        apply(request);
    }

    void update(SavingsGoalRequest request) {
        apply(request);
    }

    private void apply(SavingsGoalRequest request) {
        if (request.mode() == SavingsGoalMode.PERCENT && request.value().compareTo(ONE_HUNDRED) > 0) {
            throw new BusinessRuleException("A porcentagem vai até 100%.");
        }
        this.mode = request.mode();
        this.value = MoneyUtils.normalize(request.value());
    }

    /** Quanto guardar num mês com essa renda. Porcentagem de renda zero dá zero. */
    BigDecimal targetFor(BigDecimal income) {
        if (mode == SavingsGoalMode.AMOUNT) {
            return value;
        }
        // movePointLeft(2) divide por 100 sem arredondar; o arredondamento acontece uma vez só, no fim.
        return MoneyUtils.normalize(income.multiply(value).movePointLeft(2));
    }

    SavingsGoalMode getMode() {
        return mode;
    }

    BigDecimal getValue() {
        return value;
    }
}
