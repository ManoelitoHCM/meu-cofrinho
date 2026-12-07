package com.meucofrinho.couple;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

interface CoupleInviteRepository extends JpaRepository<CoupleInvite, UUID> {

    /**
     * SELECT ... FOR UPDATE: trava o convite até o fim da transação. Duas pessoas usando o mesmo
     * código ao mesmo tempo esperam uma pela outra, e a segunda já não acha o convite.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<CoupleInvite> findByCodeHash(String codeHash);
}
