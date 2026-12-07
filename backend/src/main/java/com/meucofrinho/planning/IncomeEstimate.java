package com.meucofrinho.planning;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * A conta de uma renda bruta: grossAmount − inss − incomeTax = netAmount.
 * Nas férias, todos os valores são o que muda em relação a um mês comum, e incomeTax pode ser
 * negativo: o IR das férias é calculado à parte do salário e o mês pode pagar menos.
 */
record IncomeEstimate(
        BigDecimal grossAmount,
        BigDecimal inss,
        BigDecimal incomeTax,
        BigDecimal netAmount,
        @Schema(nullable = true, description = "Terço de férias sobre os dias de descanso") BigDecimal vacationBonus,
        @Schema(nullable = true, description = "Abono dos dias vendidos, com o terço deles") BigDecimal vacationAllowance) {

    static IncomeEstimate of(BigDecimal gross, BigDecimal inss, BigDecimal incomeTax) {
        return new IncomeEstimate(gross, inss, incomeTax, gross.subtract(inss).subtract(incomeTax), null, null);
    }
}
