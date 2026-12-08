package com.meucofrinho.couple;

import jakarta.validation.constraints.NotNull;

/** A pessoa aceita (ou deixa de aceitar) dividir pela renda. Só vale quando os dois aceitam (D-204). */
public record CoupleIncomeSplitRequest(@NotNull Boolean shareIncome) {
}
