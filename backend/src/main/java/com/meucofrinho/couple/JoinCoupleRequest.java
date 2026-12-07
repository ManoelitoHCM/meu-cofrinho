package com.meucofrinho.couple;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** O código recebido da outra pessoa, com ou sem traço ("ABCD-EFGH"). */
public record JoinCoupleRequest(@NotBlank @Size(max = 20) String code) {
}
