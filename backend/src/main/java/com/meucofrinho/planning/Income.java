package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.MoneyUtils;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Dinheiro que entra: salário, 13º, renda extra. Mesmo formato das contas fixas (D-160):
 * mensal ou anual, com início e fim opcional ("freela até junho").
 */
@Entity
@Table(name = "incomes")
class Income {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private IncomeFrequency frequency;

    private Integer paymentMonth;

    /** YearMonth não tem tipo no banco: guardamos o dia 1 do mês. */
    @Column(nullable = false)
    private LocalDate startMonth;

    private LocalDate endMonth;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected Income() {
    }

    Income(UUID userId, IncomeRequest request) {
        this.userId = userId;
        apply(request);
    }

    void update(IncomeRequest request) {
        apply(request);
    }

    private void apply(IncomeRequest request) {
        if (request.frequency() == IncomeFrequency.YEARLY && request.paymentMonth() == null) {
            throw new BusinessRuleException("Renda anual precisa do mês em que entra.");
        }
        if (request.endMonth() != null && request.endMonth().isBefore(request.startMonth())) {
            throw new BusinessRuleException("O mês final não pode ser antes do mês inicial.");
        }

        this.name = request.name().trim();
        this.amount = MoneyUtils.normalize(request.amount());
        this.frequency = request.frequency();
        this.paymentMonth = request.frequency() == IncomeFrequency.YEARLY ? request.paymentMonth() : null;
        this.startMonth = request.startMonth().atDay(1);
        this.endMonth = request.endMonth() == null ? null : request.endMonth().atDay(1);
    }

    /** A renda entra neste mês do calendário? */
    boolean occursIn(YearMonth month) {
        if (month.isBefore(getStartMonth())) {
            return false;
        }
        if (endMonth != null && month.isAfter(getEndMonth())) {
            return false;
        }
        return frequency == IncomeFrequency.MONTHLY || month.getMonthValue() == paymentMonth;
    }

    UUID getId() {
        return id;
    }

    String getName() {
        return name;
    }

    BigDecimal getAmount() {
        return amount;
    }

    IncomeFrequency getFrequency() {
        return frequency;
    }

    Integer getPaymentMonth() {
        return paymentMonth;
    }

    YearMonth getStartMonth() {
        return YearMonth.from(startMonth);
    }

    YearMonth getEndMonth() {
        return endMonth == null ? null : YearMonth.from(endMonth);
    }
}
