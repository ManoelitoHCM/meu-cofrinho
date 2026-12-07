package com.meucofrinho.auth;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Código de recuperação do MFA. Guarda só o hash, como o refresh token. */
@Entity
@Table(name = "mfa_recovery_codes")
class MfaRecoveryCode {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 64)
    private String codeHash;

    // Só as consultas do repositório leem (...UsedAtIsNull); o código Java só grava.
    @SuppressWarnings("unused")
    private Instant usedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected MfaRecoveryCode() {
    }

    MfaRecoveryCode(UUID userId, String codeHash) {
        this.userId = userId;
        this.codeHash = codeHash;
    }

    void markUsed(Instant now) {
        this.usedAt = now;
    }
}
