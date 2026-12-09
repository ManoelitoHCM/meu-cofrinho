package com.meucofrinho.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    /** Gasta o token: 1 para a primeira chamada, 0 para quem chegou depois (o banco faz uma de cada vez). */
    @Modifying
    @Query("update RefreshToken t set t.revokedAt = :now where t.id = :id and t.revokedAt is null")
    int revokeIfActive(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying
    @Query("update RefreshToken t set t.revokedAt = :now where t.userId = :userId and t.revokedAt is null")
    int revokeAllActiveByUserId(@Param("userId") UUID userId, @Param("now") Instant now);

    /** Apaga os tokens das sessões do usuário, menos os da indicada (a de quem fez o pedido). */
    @Modifying
    @Query("delete from RefreshToken t where t.userId = :userId and t.sessionId <> :sessionId")
    int deleteOtherSessions(@Param("userId") UUID userId, @Param("sessionId") UUID sessionId);

    @Modifying
    @Query("delete from RefreshToken t where t.userId = :userId")
    int deleteAllByUserId(@Param("userId") UUID userId);

    @Modifying
    @Query("delete from RefreshToken t where t.expiresAt < :now")
    int deleteAllExpiredBefore(@Param("now") Instant now);
}
