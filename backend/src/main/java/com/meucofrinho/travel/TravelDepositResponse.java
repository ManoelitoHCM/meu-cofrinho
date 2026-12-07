package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** mine: o aporte é de quem está vendo. Na meta do casal, cada um só apaga o seu (D-190). */
record TravelDepositResponse(UUID id, BigDecimal amount, LocalDate depositDate, boolean mine) {

    static TravelDepositResponse from(TravelDeposit deposit, UUID userId) {
        return new TravelDepositResponse(deposit.getId(), deposit.getAmount(), deposit.getDepositDate(),
                deposit.getUserId().equals(userId));
    }
}
