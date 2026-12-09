package com.meucofrinho.auth;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface MfaSettingsRepository extends JpaRepository<MfaSettings, UUID> {

    /** Gasta o código do passo: 1 para a primeira chamada, 0 se ele (ou um mais novo) já foi usado. */
    @Modifying
    @Query("update MfaSettings s set s.lastUsedStep = :step "
            + "where s.userId = :userId and (s.lastUsedStep is null or s.lastUsedStep < :step)")
    int markStepUsed(@Param("userId") UUID userId, @Param("step") long step);
}
