package com.meucofrinho.travel;

import java.util.UUID;

import com.meucofrinho.couple.CoupleQueries.Partner;

/**
 * Quem está vendo as metas e o parceiro dessa pessoa (null sem vínculo). Decide o que ela vê, o que
 * pode alterar e se a parcela é dividida (D-190).
 */
record GoalViewer(UUID userId, Partner partner) {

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
}
