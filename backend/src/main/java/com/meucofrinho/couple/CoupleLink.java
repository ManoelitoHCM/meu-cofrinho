package com.meucofrinho.couple;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Um lado do vínculo: a pessoa (userId), o parceiro dela e o que ela escolheu compartilhar.
 * Cada casal tem duas linhas, uma de cada lado; o banco recusa uma sem a outra (V12).
 */
@Entity
@Table(name = "couple_links")
class CoupleLink {

    @Id
    private UUID userId;

    @Column(nullable = false, updatable = false)
    private UUID partnerId;

    /** Começa desligado: nada fica visível para o parceiro sem a pessoa ligar. */
    @Column(nullable = false)
    private boolean shareMonthlyTotal;

    /** Aceita dividir o acerto e as metas de viagem pela renda. Só vale com os dois aceitando (D-204). */
    @Column(nullable = false)
    private boolean shareIncomeRatio;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected CoupleLink() {
    }

    CoupleLink(UUID userId, UUID partnerId) {
        this.userId = userId;
        this.partnerId = partnerId;
    }

    UUID getUserId() {
        return userId;
    }

    UUID getPartnerId() {
        return partnerId;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    boolean isShareMonthlyTotal() {
        return shareMonthlyTotal;
    }

    void setShareMonthlyTotal(boolean shareMonthlyTotal) {
        this.shareMonthlyTotal = shareMonthlyTotal;
    }

    boolean isShareIncomeRatio() {
        return shareIncomeRatio;
    }

    void setShareIncomeRatio(boolean shareIncomeRatio) {
        this.shareIncomeRatio = shareIncomeRatio;
    }
}
