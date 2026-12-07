package com.meucofrinho.couple;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Convite em aberto. Um por pessoa: gerar outro troca o código e o prazo. */
@Entity
@Table(name = "couple_invites")
class CoupleInvite {

    @Id
    private UUID userId;

    @Column(nullable = false, length = 64)
    private String codeHash;

    @Column(nullable = false)
    private Instant expiresAt;

    protected CoupleInvite() {
    }

    CoupleInvite(UUID userId, String codeHash, Instant expiresAt) {
        this.userId = userId;
        renew(codeHash, expiresAt);
    }

    void renew(String codeHash, Instant expiresAt) {
        this.codeHash = codeHash;
        this.expiresAt = expiresAt;
    }

    boolean isValidAt(Instant now) {
        return now.isBefore(expiresAt);
    }

    UUID getUserId() {
        return userId;
    }

    Instant getExpiresAt() {
        return expiresAt;
    }
}
