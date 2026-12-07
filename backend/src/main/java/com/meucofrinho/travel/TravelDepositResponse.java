package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

record TravelDepositResponse(UUID id, BigDecimal amount, LocalDate depositDate) {

    static TravelDepositResponse from(TravelDeposit deposit) {
        return new TravelDepositResponse(deposit.getId(), deposit.getAmount(), deposit.getDepositDate());
    }
}
