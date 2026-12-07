package com.meucofrinho.couple;

import jakarta.validation.constraints.NotNull;

/** O que a pessoa mostra ao parceiro. Por enquanto, só o total gasto do mês (D-168). */
public record CoupleSharingRequest(@NotNull Boolean shareMonthlyTotal) {
}
