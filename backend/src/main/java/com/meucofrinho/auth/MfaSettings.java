package com.meucofrinho.auth;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Segredo TOTP de um usuário. O id é o próprio userId: no máximo uma linha por pessoa. */
@Entity
@Table(name = "mfa_settings")
class MfaSettings {

    @Id
    private UUID userId;

    @Column(nullable = false, length = 200)
    private String secretEncrypted;

    private Instant enabledAt;

    private Long lastUsedStep;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected MfaSettings() {
    }

    MfaSettings(UUID userId, String secretEncrypted) {
        this.userId = userId;
        this.secretEncrypted = secretEncrypted;
    }

    String getSecretEncrypted() {
        return secretEncrypted;
    }

    boolean isEnabled() {
        return enabledAt != null;
    }

    /** Recomeçar a ativação gera um segredo novo; o QR code antigo deixa de valer. */
    void replaceSecret(String secretEncrypted) {
        this.secretEncrypted = secretEncrypted;
        this.lastUsedStep = null;
    }

    void enable(Instant now) {
        this.enabledAt = now;
    }

    /**
     * Aceita o passo de tempo só se ele for mais novo que o último usado.
     * Assim, um código visto por alguém (por cima do ombro, num print) não serve uma segunda vez.
     */
    boolean markStepUsed(long step) {
        if (lastUsedStep != null && step <= lastUsedStep) {
            return false;
        }
        lastUsedStep = step;
        return true;
    }
}
