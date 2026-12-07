package com.meucofrinho.card;

import java.math.BigDecimal;
import java.time.Instant;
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
 * Regras do cartão ficam na própria entidade: qualquer caminho que crie ou altere um
 * cartão passa por apply(), então a regra do teto não tem como ser esquecida.
 */
@Entity
@Table(name = "cards")
public class Card {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CardBrand brand;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal creditLimit;

    /** Teto de gastos que o usuário define para si. Opcional. */
    @Column(precision = 12, scale = 2)
    private BigDecimal monthlyBudget;

    @Column(nullable = false)
    private int dueDay;

    /** A fatura fecha N dias corridos antes do vencimento (ver BillingCycle). */
    @Column(nullable = false)
    private int closingDaysBeforeDue;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected Card() {
    }

    Card(UUID userId, String name, CardBrand brand, BigDecimal creditLimit,
            BigDecimal monthlyBudget, int dueDay, int closingDaysBeforeDue) {
        this.userId = userId;
        apply(name, brand, creditLimit, monthlyBudget, dueDay, closingDaysBeforeDue);
    }

    void update(String name, CardBrand brand, BigDecimal creditLimit,
            BigDecimal monthlyBudget, int dueDay, int closingDaysBeforeDue) {
        apply(name, brand, creditLimit, monthlyBudget, dueDay, closingDaysBeforeDue);
    }

    private void apply(String name, CardBrand brand, BigDecimal creditLimit,
            BigDecimal monthlyBudget, int dueDay, int closingDaysBeforeDue) {
        BigDecimal normalizedLimit = MoneyUtils.normalize(creditLimit);
        BigDecimal normalizedBudget = monthlyBudget == null ? null : MoneyUtils.normalize(monthlyBudget);

        if (normalizedBudget != null && normalizedBudget.compareTo(normalizedLimit) > 0) {
            throw new BusinessRuleException("O teto mensal não pode ser maior que o limite do cartão.");
        }

        this.name = name.trim();
        this.brand = brand;
        this.creditLimit = normalizedLimit;
        this.monthlyBudget = normalizedBudget;
        this.dueDay = dueDay;
        this.closingDaysBeforeDue = closingDaysBeforeDue;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getName() {
        return name;
    }

    public CardBrand getBrand() {
        return brand;
    }

    public BigDecimal getCreditLimit() {
        return creditLimit;
    }

    public BigDecimal getMonthlyBudget() {
        return monthlyBudget;
    }

    public int getDueDay() {
        return dueDay;
    }

    public int getClosingDaysBeforeDue() {
        return closingDaysBeforeDue;
    }

    public BillingCycle billingCycle() {
        return new BillingCycle(dueDay, closingDaysBeforeDue);
    }
}
