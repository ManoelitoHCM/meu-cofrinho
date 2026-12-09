package com.meucofrinho.auth;

import java.time.Instant;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface MfaRecoveryCodeRepository extends JpaRepository<MfaRecoveryCode, UUID> {

    /** Gasta o código: 1 para a primeira chamada, 0 se ele não existe ou já foi usado. */
    @Modifying
    @Query("update MfaRecoveryCode c set c.usedAt = :now "
            + "where c.userId = :userId and c.codeHash = :codeHash and c.usedAt is null")
    int markUsed(@Param("userId") UUID userId, @Param("codeHash") String codeHash, @Param("now") Instant now);

    long countByUserIdAndUsedAtIsNull(UUID userId);

    @Modifying
    @Query("delete from MfaRecoveryCode c where c.userId = :userId")
    int deleteAllByUserId(@Param("userId") UUID userId);
}
