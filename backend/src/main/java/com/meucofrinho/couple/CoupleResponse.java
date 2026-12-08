package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Situação do casal para quem está logado. Sem vínculo: só o prazo do convite em aberto, se houver.
 * Com vínculo: o nome do parceiro (nunca o e-mail), o que cada um compartilha e os totais do mês.
 * sharingIncome / partnerSharingIncome: quem aceitou dividir pela renda; só vale com os dois (D-204).
 */
record CoupleResponse(
        boolean linked,
        @Schema(nullable = true) String partnerName,
        boolean sharingMonthlyTotal,
        boolean partnerSharingMonthlyTotal,
        boolean sharingIncome,
        boolean partnerSharingIncome,
        @Schema(nullable = true) Instant inviteExpiresAt,
        @Schema(nullable = true) CoupleMonth month) {

    /**
     * Totais do mês atual (faturas que fecham no mês e contas fora do cartão, como na projeção).
     * O do parceiro e o do casal só vêm se o parceiro compartilha; o próprio sempre vem.
     */
    record CoupleMonth(
            String month,
            BigDecimal myTotal,
            @Schema(nullable = true) BigDecimal partnerTotal,
            @Schema(nullable = true) BigDecimal coupleTotal) {
    }

    static CoupleResponse unlinked(Instant inviteExpiresAt) {
        return new CoupleResponse(false, null, false, false, false, false, inviteExpiresAt, null);
    }

    static CoupleResponse linked(String partnerName, boolean sharing, boolean partnerSharing, boolean sharingIncome,
            boolean partnerSharingIncome, CoupleMonth month) {
        return new CoupleResponse(true, partnerName, sharing, partnerSharing, sharingIncome, partnerSharingIncome,
                null, month);
    }
}
