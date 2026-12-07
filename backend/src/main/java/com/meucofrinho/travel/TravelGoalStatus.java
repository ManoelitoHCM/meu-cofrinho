package com.meucofrinho.travel;

/** Situação da meta, calculada a cada leitura (não fica gravada). */
public enum TravelGoalStatus {
    /** Ainda falta juntar e a viagem não chegou. */
    ACTIVE,
    /** O guardado já alcançou o valor da meta. */
    REACHED,
    /** A data da viagem passou sem a meta completa. */
    EXPIRED
}
