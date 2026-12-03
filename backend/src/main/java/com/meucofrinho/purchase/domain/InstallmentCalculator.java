package com.meucofrinho.purchase.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Divide um valor em parcelas sem perder nem criar centavos.
 *
 * Todas as parcelas recebem o valor arredondado para baixo; a diferença vai para a última.
 * Ex.: R$ 100,00 em 3x = 33,33 + 33,33 + 33,34. A soma sempre bate com o total.
 */
public final class InstallmentCalculator {

    private InstallmentCalculator() {
    }

    public static List<BigDecimal> split(BigDecimal total, int count) {
        if (count < 1) {
            throw new IllegalArgumentException("Installment count must be at least 1");
        }

        BigDecimal regular = total.divide(BigDecimal.valueOf(count), 2, RoundingMode.DOWN);
        BigDecimal last = total.subtract(regular.multiply(BigDecimal.valueOf(count - 1)));

        List<BigDecimal> amounts = new ArrayList<>(count);
        for (int i = 1; i < count; i++) {
            amounts.add(regular);
        }
        amounts.add(last);
        return List.copyOf(amounts);
    }
}
