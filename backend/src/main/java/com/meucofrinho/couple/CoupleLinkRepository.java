package com.meucofrinho.couple;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface CoupleLinkRepository extends JpaRepository<CoupleLink, UUID> {

    /** Apaga os dois lados de uma vez (um DELETE só, como o banco exige). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from CoupleLink l where l.userId in (:userId, :partnerId)")
    void deletePair(UUID userId, UUID partnerId);
}
