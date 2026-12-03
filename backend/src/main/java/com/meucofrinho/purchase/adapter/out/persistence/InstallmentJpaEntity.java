package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "installments")
class InstallmentJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "purchase_id", nullable = false, updatable = false)
    private PurchaseJpaEntity purchase;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false)
    private UUID cardId;

    @Column(nullable = false, updatable = false)
    private int number;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    /** YearMonth não tem tipo no banco: guardamos o dia 1 do mês. */
    @Column(nullable = false)
    private LocalDate statementMonth;

    protected InstallmentJpaEntity() {
    }

    InstallmentJpaEntity(PurchaseJpaEntity purchase, int number) {
        this.purchase = purchase;
        this.userId = purchase.getUserId();
        this.number = number;
    }

    int getNumber() {
        return number;
    }

    BigDecimal getAmount() {
        return amount;
    }

    LocalDate getStatementMonth() {
        return statementMonth;
    }

    void update(UUID cardId, BigDecimal amount, LocalDate statementMonth) {
        this.cardId = cardId;
        this.amount = amount;
        this.statementMonth = statementMonth;
    }
}
