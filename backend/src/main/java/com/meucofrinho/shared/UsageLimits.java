package com.meucofrinho.shared;

import java.util.Locale;

/**
 * Quantidade máxima de cada cadastro por conta (D-177). Bem acima do uso de qualquer pessoa: o limite
 * serve para um script não encher o banco. Quando o plano grátis tiver limites menores, eles moram aqui.
 */
public final class UsageLimits {

    public static final int CARDS = 30;
    public static final int CATEGORIES = 100;
    /** Umas 40 compras por mês durante 20 anos. */
    public static final int PURCHASES = 10_000;
    public static final int FIXED_EXPENSES = 200;
    public static final int INCOMES = 50;
    public static final int TRAVEL_GOALS = 50;
    public static final int DEPOSITS_PER_GOAL = 1_000;

    private static final Locale PT_BR = Locale.of("pt", "BR");

    private UsageLimits() {
    }

    /**
     * Responde 422 quando já há o máximo. "what" completa a frase:
     * check(30, CARDS, "cartões por conta") → "Você chegou ao limite de 30 cartões por conta."
     */
    public static void check(long current, int max, String what) {
        if (current >= max) {
            throw new BusinessRuleException(String.format(PT_BR, "Você chegou ao limite de %,d %s.", max, what));
        }
    }
}
