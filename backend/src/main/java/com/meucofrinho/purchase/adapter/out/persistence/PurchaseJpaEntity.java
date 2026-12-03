package com.meucofrinho.purchase.adapter.out.persistence;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

/**
 * Representação da compra no banco. Separada do domínio (Purchase) de propósito:
 * anotações JPA, construtor vazio e setters ficam aqui, e o domínio continua puro.
 */
@Entity
@Table(name = "purchases")
class PurchaseJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false)
    private UUID cardId;

    private UUID categoryId;

    @Column(nullable = false, length = 100)
    private String description;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false)
    private int installmentCount;

    @Column(nullable = false)
    private LocalDate purchaseDate;

    @Column(length = 100, updatable = false)
    private String idempotencyKey;

    /**
     * orphanRemoval: parcela tirada da lista é apagada do banco.
     * BatchSize: numa listagem de 20 compras, busca as parcelas de todas numa consulta só,
     * em vez de uma consulta por compra (problema N+1).
     */
    @OneToMany(mappedBy = "purchase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("number")
    @BatchSize(size = 50)
    private List<InstallmentJpaEntity> installments = new ArrayList<>();

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected PurchaseJpaEntity() {
    }

    PurchaseJpaEntity(UUID userId, String idempotencyKey) {
        this.userId = userId;
        this.idempotencyKey = idempotencyKey;
    }

    UUID getId() {
        return id;
    }

    UUID getUserId() {
        return userId;
    }

    UUID getCardId() {
        return cardId;
    }

    void setCardId(UUID cardId) {
        this.cardId = cardId;
    }

    UUID getCategoryId() {
        return categoryId;
    }

    void setCategoryId(UUID categoryId) {
        this.categoryId = categoryId;
    }

    String getDescription() {
        return description;
    }

    void setDescription(String description) {
        this.description = description;
    }

    BigDecimal getTotalAmount() {
        return totalAmount;
    }

    void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    void setInstallmentCount(int installmentCount) {
        this.installmentCount = installmentCount;
    }

    LocalDate getPurchaseDate() {
        return purchaseDate;
    }

    void setPurchaseDate(LocalDate purchaseDate) {
        this.purchaseDate = purchaseDate;
    }

    String getIdempotencyKey() {
        return idempotencyKey;
    }

    List<InstallmentJpaEntity> getInstallments() {
        return installments;
    }
}
