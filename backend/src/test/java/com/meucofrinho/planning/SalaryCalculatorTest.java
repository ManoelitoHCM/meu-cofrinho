package com.meucofrinho.planning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.meucofrinho.shared.BusinessRuleException;

/**
 * Valores conferidos com as tabelas de 2026 por um script à parte, que refaz a conta (D-170, D-172).
 * Mudou a tabela, mude os casos.
 */
class SalaryCalculatorTest {

    @ParameterizedTest(name = "salário {0}: INSS {1}, IR {2}, líquido {3}")
    @CsvSource({
            // Só a primeira faixa do INSS, sem IR.
            "1500.00, 112.50, 0.00, 1387.50",
            "1621.00, 121.58, 0.00, 1499.42",
            // O desconto simplificado (607,20) é maior que o INSS e deixa a base na faixa isenta.
            "3000.00, 248.60, 0.00, 2751.40",
            // Até R$ 5.000 a redução de 2026 zera o IR.
            "5000.00, 501.51, 0.00, 4498.49",
            "5000.01, 501.52, 0.00, 4498.49",
            // Redução parcial: 978,62 − 0,133145 × 6.000 = 179,75 sobre 564,85.
            "6000.00, 641.51, 385.10, 4973.39",
            // Exemplo publicado: imposto de 683,10 pela tabela, redução de 113,18.
            "6500.00, 711.51, 569.92, 5218.57",
            // Em R$ 7.350 a redução chega a zero.
            "7350.00, 830.51, 884.13, 5635.36",
            // Acima do teto o INSS para em 988,09.
            "10000.00, 988.09, 1569.55, 7442.36"
    })
    void shouldComputeMonthlySalary(String salary, String inss, String incomeTax, String net) {
        IncomeEstimate result = estimate(IncomeType.GROSS_SALARY, salary, null, null);

        assertThat(result.grossAmount()).isEqualByComparingTo(salary);
        assertThat(result.inss()).isEqualByComparingTo(inss);
        assertThat(result.incomeTax()).isEqualByComparingTo(incomeTax);
        assertThat(result.netAmount()).isEqualByComparingTo(net);
        assertThat(result.vacationBonus()).isNull();
    }

    @ParameterizedTest(name = "13º {0} de {1}: bruto {2}, INSS {3}, IR {4}, líquido {5}")
    @CsvSource({
            // 1ª parcela: metade, sem desconto.
            "THIRTEENTH_FIRST, 6000.00, 3000.00, 0.00, 0.00, 3000.00",
            // 2ª parcela: a outra metade, menos INSS e IR do 13º inteiro.
            "THIRTEENTH_SECOND, 6000.00, 3000.00, 641.51, 385.10, 1973.39",
            "THIRTEENTH_SINGLE, 6000.00, 6000.00, 641.51, 385.10, 4973.39",
            // Sem o desconto simplificado no 13º: a base de R$ 5.000 fica acima do que a redução zera.
            "THIRTEENTH_SINGLE, 5000.00, 5000.00, 501.51, 23.78, 4474.71",
            "THIRTEENTH_SECOND, 3000.00, 1500.00, 248.60, 0.00, 1251.40",
            "THIRTEENTH_SECOND, 10000.00, 5000.00, 988.09, 1569.55, 2442.36",
            // Centavo ímpar: a 1ª parcela arredonda e a 2ª fica com o resto.
            "THIRTEENTH_FIRST, 6000.01, 3000.00, 0.00, 0.00, 3000.00",
            "THIRTEENTH_SECOND, 6000.01, 3000.01, 641.52, 385.10, 1973.39"
    })
    void shouldComputeThirteenthSalary(IncomeType part, String salary, String gross, String inss,
            String incomeTax, String net) {
        IncomeEstimate result = estimate(part, salary, null, null);

        assertThat(result.grossAmount()).isEqualByComparingTo(gross);
        assertThat(result.inss()).isEqualByComparingTo(inss);
        assertThat(result.incomeTax()).isEqualByComparingTo(incomeTax);
        assertThat(result.netAmount()).isEqualByComparingTo(net);
    }

    @ParameterizedTest(name = "férias de {1} dias + {2} vendidos sobre {0}: a mais {6}")
    @CsvSource({
            // Abaixo de R$ 5.000 com o terço: sem IR, só o INSS a mais.
            "3000.00, 30, 0, 1000.00, 0.00, 120.00, 0.00, 880.00",
            "3600.00, 15, 0, 600.00, 0.00, 72.00, 0.00, 528.00",
            // O recibo de R$ 8.000 passa de R$ 7.350 e perde a redução: o terço paga caro.
            "6000.00, 30, 0, 2000.00, 0.00, 280.00, 652.75, 1067.25",
            // Abono sem INSS nem IR, e o IR do mês cai: férias e salário são tributados à parte.
            "6000.00, 20, 10, 1333.33, 2666.67, 186.67, -262.65, 4075.98",
            "7000.00, 20, 10, 1555.56, 3111.11, 206.58, -287.50, 4747.59",
            // Acima do teto o INSS não muda.
            "10000.00, 30, 0, 3333.33, 0.00, 0.00, 916.66, 2416.67"
    })
    void shouldComputeVacationExtra(String salary, int days, int sold, String bonus, String allowance,
            String inss, String incomeTax, String net) {
        IncomeEstimate result = estimate(IncomeType.VACATION, salary, days, sold);

        assertThat(result.vacationBonus()).isEqualByComparingTo(bonus);
        assertThat(result.vacationAllowance()).isEqualByComparingTo(allowance);
        assertThat(result.grossAmount()).isEqualByComparingTo(new BigDecimal(bonus).add(new BigDecimal(allowance)));
        assertThat(result.inss()).isEqualByComparingTo(inss);
        assertThat(result.incomeTax()).isEqualByComparingTo(incomeTax);
        assertThat(result.netAmount()).isEqualByComparingTo(net);
    }

    @Test
    void shouldRejectInvalidVacationDays() {
        assertThatThrownBy(() -> estimate(IncomeType.VACATION, "5000.00", null, 0))
                .isInstanceOf(BusinessRuleException.class).hasMessage("As férias têm de 5 a 30 dias.");
        assertThatThrownBy(() -> estimate(IncomeType.VACATION, "5000.00", 4, 0))
                .hasMessage("As férias têm de 5 a 30 dias.");
        assertThatThrownBy(() -> estimate(IncomeType.VACATION, "5000.00", 15, 11))
                .hasMessage("Dá para vender no máximo 10 dias de férias.");
        assertThatThrownBy(() -> estimate(IncomeType.VACATION, "5000.00", 25, 10))
                .hasMessage("Os dias de férias e os vendidos somam no máximo 30.");
    }

    @Test
    void shouldRejectEstimateOfNetIncome() {
        assertThatThrownBy(() -> estimate(IncomeType.NET, "5000.00", null, null))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void shouldCapInssAtTheCeiling() {
        assertThat(SalaryCalculator.inss(new BigDecimal("8475.55"))).isEqualByComparingTo("988.09");
        assertThat(SalaryCalculator.inss(new BigDecimal("30000.00"))).isEqualByComparingTo("988.09");
    }

    @Test
    void shouldAlwaysAddUpToTheGross() {
        for (int salary = 100; salary <= 20000; salary += 137) {
            for (IncomeType type : IncomeType.values()) {
                if (type == IncomeType.NET) {
                    continue;
                }
                IncomeEstimate result = estimate(type, String.valueOf(salary), 20, 10);

                assertThat(result.inss().add(result.incomeTax()).add(result.netAmount()))
                        .isEqualByComparingTo(result.grossAmount());
                assertThat(result.netAmount()).isPositive();
            }
        }
    }

    private static IncomeEstimate estimate(IncomeType type, String salary, Integer days, Integer sold) {
        return SalaryCalculator.estimate(type, new BigDecimal(salary), days, sold);
    }
}
