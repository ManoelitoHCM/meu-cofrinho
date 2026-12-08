package com.meucofrinho.couple;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import java.util.UUID;

import com.meucofrinho.shared.MoneyUtils;

/**
 * Contas do acerto do casal (D-203, D-204). Classe pura, sem Spring nem banco.
 *
 * Os dois precisam chegar ao mesmo resultado, cada um do seu lado. Por isso a conta parte sempre da
 * mesma pessoa (a de menor id): ela recebe a parte arredondada, e a outra fica com o que sobra. Assim
 * as duas partes somam o total e o saldo de um é exatamente o do outro com o sinal trocado.
 */
final class SettlementCalculator {

    /** Fração com quatro casas: 0,6000 é 60%. */
    static final int SHARE_SCALE = 4;
    static final BigDecimal HALF = new BigDecimal("0.5000");

    record Split(BigDecimal myPart, BigDecimal partnerPart, BigDecimal balance) {
    }

    private SettlementCalculator() {
    }

    /** A fração da renda do casal que é de quem está vendo; vazio se um dos dois não tem renda no mês. */
    static Optional<BigDecimal> incomeShare(UUID me, BigDecimal myIncome, UUID partner, BigDecimal partnerIncome) {
        if (myIncome.signum() <= 0 || partnerIncome.signum() <= 0) {
            return Optional.empty();
        }
        boolean meFirst = isFirst(me, partner);
        BigDecimal firstIncome = meFirst ? myIncome : partnerIncome;
        BigDecimal firstShare = firstIncome.divide(myIncome.add(partnerIncome), SHARE_SCALE, RoundingMode.HALF_EVEN);
        return Optional.of(meFirst ? firstShare : BigDecimal.ONE.subtract(firstShare));
    }

    /** Quanto cabe a cada um do que os dois pagaram, e o saldo de quem está vendo (positivo: o parceiro deve). */
    static Split split(UUID me, BigDecimal myPaid, UUID partner, BigDecimal partnerPaid, BigDecimal myShare) {
        boolean meFirst = isFirst(me, partner);
        BigDecimal total = myPaid.add(partnerPaid);
        BigDecimal firstShare = meFirst ? myShare : BigDecimal.ONE.subtract(myShare);
        BigDecimal firstPart = MoneyUtils.normalize(total.multiply(firstShare));
        BigDecimal secondPart = MoneyUtils.normalize(total.subtract(firstPart));
        BigDecimal myPart = meFirst ? firstPart : secondPart;
        BigDecimal partnerPart = meFirst ? secondPart : firstPart;
        return new Split(myPart, partnerPart, MoneyUtils.normalize(myPaid.subtract(myPart)));
    }

    /** 0,6000 vira 60,00. */
    static BigDecimal percent(BigDecimal share) {
        return MoneyUtils.normalize(share.movePointRight(2));
    }

    private static boolean isFirst(UUID me, UUID partner) {
        return me.compareTo(partner) < 0;
    }
}
