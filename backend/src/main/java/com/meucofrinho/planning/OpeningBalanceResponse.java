package com.meucofrinho.planning;

import java.math.BigDecimal;

/** month (AAAA-MM): o saldo é o do começo deste mês, o mês em que a pessoa informou. */
record OpeningBalanceResponse(BigDecimal amount, String month) {

    static OpeningBalanceResponse from(OpeningBalance balance) {
        return new OpeningBalanceResponse(balance.getAmount(), balance.getMonth().toString());
    }
}
