package com.meucofrinho.couple;

import java.time.Instant;

/** O código aparece só nesta resposta: o banco guarda o hash, então não dá para mostrá-lo de novo. */
record CoupleInviteResponse(String code, Instant expiresAt) {
}
