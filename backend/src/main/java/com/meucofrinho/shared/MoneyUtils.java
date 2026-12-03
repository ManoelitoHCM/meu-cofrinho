package com.meucofrinho.shared;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Regras únicas para valores em reais. Todo valor monetário do sistema passa por aqui
 * antes de ser guardado ou comparado.
 *
 * Por que BigDecimal e não double: double guarda binário aproximado, então 0.1 + 0.2 dá
 * 0.30000000000000004. Em dinheiro esse erro se acumula e a fatura não fecha.
 */
public final class MoneyUtils {

    public static final int SCALE = 2;

    /**
     * HALF_EVEN ("arredondamento bancário"): no empate (x,xx5) arredonda para o par.
     * Ao longo de muitas operações, os arredondamentos para cima e para baixo se compensam.
     */
    public static final RoundingMode ROUNDING_MODE = RoundingMode.HALF_EVEN;

    private MoneyUtils() {
    }

    /** Ajusta o valor para 2 casas. Recusa null para o erro aparecer aqui, e não lá na frente. */
    public static BigDecimal normalize(BigDecimal value) {
        if (value == null) {
            throw new IllegalArgumentException("Monetary value must not be null");
        }
        return value.setScale(SCALE, ROUNDING_MODE);
    }

    /** Atalho para testes e constantes: MoneyUtils.of("10.50"). Nunca use new BigDecimal(double). */
    public static BigDecimal of(String value) {
        return normalize(new BigDecimal(value));
    }

    public static boolean isPositive(BigDecimal value) {
        return value != null && value.signum() > 0;
    }
}
