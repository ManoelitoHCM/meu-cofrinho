package com.meucofrinho.travel;

import java.math.BigDecimal;
import java.util.UUID;

import com.meucofrinho.couple.CoupleQueries.Partner;

/**
 * Quem está vendo as metas e o parceiro dessa pessoa (null sem vínculo). Decide o que ela vê, o que
 * pode alterar e se a parcela é dividida (D-190). coupleShare: a parte dessa pessoa nas metas divididas,
 * metade ou a proporção da renda quando os dois aceitam (D-204).
 */
record GoalViewer(UUID userId, Partner partner, BigDecimal coupleShare) {

    UUID partnerId() {
        return partner == null ? null : partner.id();
    }

    String partnerName() {
        return partner == null ? null : partner.name();
    }

    boolean owns(TravelGoal goal) {
        return goal.isOwnedBy(userId);
    }

    /**
     * Dividida agora: a meta é minha e está dividida com o meu parceiro atual, ou é do parceiro (essa eu
     * só vejo se ele a dividiu comigo e ainda estamos vinculados).
     */
    boolean sharesNow(TravelGoal goal) {
        return !owns(goal) || goal.isSharedWith(partnerId());
    }

    /** A parte de quem está vendo na parcela da meta: tudo, se não é dividida. */
    BigDecimal shareOf(TravelGoal goal) {
        return sharesNow(goal) ? coupleShare : BigDecimal.ONE;
    }
}
