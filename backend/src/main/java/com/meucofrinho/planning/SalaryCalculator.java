package com.meucofrinho.planning;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

import com.meucofrinho.shared.BusinessRuleException;
import com.meucofrinho.shared.MoneyUtils;

/**
 * Do salário bruto de CLT ao que entra: salário do mês, 13º e férias, com as tabelas de 2026
 * (D-170, D-172). Lógica pura, como o PlanningCalculator. É uma estimativa: não conta dependentes,
 * pensão nem outros descontos do contracheque.
 *
 * As tabelas mudam todo ano (o INSS em janeiro): atualize aqui e os casos do SalaryCalculatorTest.
 */
final class SalaryCalculator {

    /** Uma faixa do INSS: a alíquota vale para a parte do salário até upTo. */
    private record InssBracket(BigDecimal upTo, BigDecimal rate) {
    }

    /** Uma faixa do IR: imposto = base × alíquota − dedução. upTo null = sem limite. */
    private record IncomeTaxBracket(BigDecimal upTo, BigDecimal rate, BigDecimal deduction) {
    }

    /** Portaria Interministerial MPS/MF nº 13/2026. Acima da última faixa (o teto), o desconto não cresce. */
    private static final List<InssBracket> INSS_2026 = List.of(
            new InssBracket(new BigDecimal("1621.00"), new BigDecimal("0.075")),
            new InssBracket(new BigDecimal("2902.84"), new BigDecimal("0.09")),
            new InssBracket(new BigDecimal("4354.27"), new BigDecimal("0.12")),
            new InssBracket(new BigDecimal("8475.55"), new BigDecimal("0.14")));

    /** Tabela mensal da Receita Federal a partir de janeiro de 2026 (Lei nº 15.191/2025). */
    private static final List<IncomeTaxBracket> INCOME_TAX_2026 = List.of(
            new IncomeTaxBracket(new BigDecimal("2428.80"), BigDecimal.ZERO, BigDecimal.ZERO),
            new IncomeTaxBracket(new BigDecimal("2826.65"), new BigDecimal("0.075"), new BigDecimal("182.16")),
            new IncomeTaxBracket(new BigDecimal("3751.05"), new BigDecimal("0.15"), new BigDecimal("394.16")),
            new IncomeTaxBracket(new BigDecimal("4664.68"), new BigDecimal("0.225"), new BigDecimal("675.49")),
            new IncomeTaxBracket(null, new BigDecimal("0.275"), new BigDecimal("908.73")));

    /** Desconto simplificado mensal: vale no lugar do INSS quando for maior. Não vale no 13º. */
    private static final BigDecimal SIMPLIFIED_DISCOUNT = new BigDecimal("607.20");

    /** Redução da Lei nº 15.270/2025: zera o IR até R$ 5.000 e diminui até sumir em R$ 7.350. */
    private static final BigDecimal FULL_REDUCTION_LIMIT = new BigDecimal("5000.00");
    private static final BigDecimal FULL_REDUCTION_MAX = new BigDecimal("312.89");
    private static final BigDecimal PARTIAL_REDUCTION_LIMIT = new BigDecimal("7350.00");
    private static final BigDecimal PARTIAL_REDUCTION_BASE = new BigDecimal("978.62");
    private static final BigDecimal PARTIAL_REDUCTION_FACTOR = new BigDecimal("0.133145");

    private static final BigDecimal ZERO = MoneyUtils.normalize(BigDecimal.ZERO);
    private static final BigDecimal DAYS_IN_MONTH = BigDecimal.valueOf(30);
    private static final BigDecimal THREE = BigDecimal.valueOf(3);
    private static final BigDecimal TWO = BigDecimal.valueOf(2);

    private SalaryCalculator() {
    }

    /** A conta de uma renda que não é líquida. vacationDays e soldVacationDays só valem nas férias. */
    static IncomeEstimate estimate(IncomeType type, BigDecimal salary, Integer vacationDays,
            Integer soldVacationDays) {
        BigDecimal gross = MoneyUtils.normalize(salary);
        return switch (type) {
            case NET -> throw new BusinessRuleException("Renda líquida não tem conta: o valor já é o que entra.");
            case GROSS_SALARY -> monthly(gross);
            case THIRTEENTH_FIRST, THIRTEENTH_SECOND, THIRTEENTH_SINGLE -> thirteenth(gross, type);
            case VACATION -> {
                checkVacationDays(vacationDays, soldVacationDays);
                yield vacation(gross, vacationDays, soldVacationDays == null ? 0 : soldVacationDays);
            }
        };
    }

    /** Férias de 5 a 30 dias; dá para vender até 10 (um terço), e os dois somam no máximo 30. */
    static void checkVacationDays(Integer vacationDays, Integer soldVacationDays) {
        int sold = soldVacationDays == null ? 0 : soldVacationDays;
        if (vacationDays == null || vacationDays < 5 || vacationDays > 30) {
            throw new BusinessRuleException("As férias têm de 5 a 30 dias.");
        }
        if (sold < 0 || sold > 10) {
            throw new BusinessRuleException("Dá para vender no máximo 10 dias de férias.");
        }
        if (vacationDays + sold > 30) {
            throw new BusinessRuleException("Os dias de férias e os vendidos somam no máximo 30.");
        }
    }

    /** Salário do mês: INSS e IR mensal. */
    static IncomeEstimate monthly(BigDecimal gross) {
        BigDecimal inss = inss(gross);
        return IncomeEstimate.of(gross, inss, monthlyIncomeTax(gross, inss));
    }

    /**
     * 13º: a 1ª parcela é metade do salário, sem desconto. O INSS e o IR são do 13º inteiro e saem
     * na 2ª parcela (ou na única). O IR é só na fonte, à parte do salário, e também tem a redução de 2026.
     */
    static IncomeEstimate thirteenth(BigDecimal salary, IncomeType part) {
        BigDecimal firstHalf = MoneyUtils.normalize(salary.divide(TWO, MoneyUtils.SCALE, RoundingMode.HALF_EVEN));
        if (part == IncomeType.THIRTEENTH_FIRST) {
            return IncomeEstimate.of(firstHalf, ZERO, ZERO);
        }
        BigDecimal inss = inss(salary);
        BigDecimal incomeTax = thirteenthIncomeTax(salary, inss);
        BigDecimal gross = part == IncomeType.THIRTEENTH_SINGLE ? salary : salary.subtract(firstHalf);
        return IncomeEstimate.of(gross, inss, incomeTax);
    }

    /**
     * Férias: o que entra a mais no mês em que a pessoa sai de férias, comparado com um mês comum.
     * O salário dos dias de descanso já está no salário; a mais vêm o terço e o abono dos dias vendidos.
     * O recibo de férias (dias + terço) tem IR calculado à parte do salário dos dias trabalhados; o INSS
     * é do mês inteiro. O abono e o terço dele não têm INSS nem IR. Considera as férias dentro do mês.
     */
    static IncomeEstimate vacation(BigDecimal salary, int vacationDays, int soldVacationDays) {
        BigDecimal vacationPay = dayPay(salary, vacationDays);
        BigDecimal bonus = third(vacationPay);
        BigDecimal soldPay = dayPay(salary, soldVacationDays);
        BigDecimal allowance = soldPay.add(third(soldPay));

        BigDecimal receipt = vacationPay.add(bonus);
        BigDecimal workedPay = salary.subtract(vacationPay);
        BigDecimal monthInss = inss(salary.add(bonus));
        BigDecimal receiptInss = inss(receipt);
        BigDecimal monthIncomeTax = monthlyIncomeTax(receipt, receiptInss)
                .add(monthlyIncomeTax(workedPay, monthInss.subtract(receiptInss)));

        BigDecimal usualInss = inss(salary);
        BigDecimal usualIncomeTax = monthlyIncomeTax(salary, usualInss);
        BigDecimal gross = bonus.add(allowance);
        BigDecimal extraInss = monthInss.subtract(usualInss);
        BigDecimal extraIncomeTax = monthIncomeTax.subtract(usualIncomeTax);
        return new IncomeEstimate(gross, extraInss, extraIncomeTax, gross.subtract(extraInss).subtract(extraIncomeTax),
                bonus, allowance);
    }

    /** Progressivo: cada alíquota só incide na parte do salário dentro da faixa dela. */
    static BigDecimal inss(BigDecimal gross) {
        BigDecimal total = BigDecimal.ZERO;
        BigDecimal lower = BigDecimal.ZERO;
        for (InssBracket bracket : INSS_2026) {
            if (gross.compareTo(lower) <= 0) {
                break;
            }
            BigDecimal portion = gross.min(bracket.upTo()).subtract(lower);
            total = total.add(portion.multiply(bracket.rate()));
            lower = bracket.upTo();
        }
        return MoneyUtils.normalize(total);
    }

    /** IR mensal: base = bruto − (INSS ou desconto simplificado, o maior), depois a redução de 2026. */
    static BigDecimal monthlyIncomeTax(BigDecimal gross, BigDecimal inss) {
        BigDecimal tax = tableTax(gross.subtract(inss.max(SIMPLIFIED_DISCOUNT)));
        return tax.subtract(reduction(gross, tax));
    }

    /**
     * IR do 13º: só na fonte, à parte do salário, sem o desconto simplificado (que a lei prevê só para
     * a incidência mensal). A redução vale também aqui (Lei 15.270/2025, que criou o art. 3º-A da Lei 9.250, §3º).
     */
    static BigDecimal thirteenthIncomeTax(BigDecimal gross, BigDecimal inss) {
        BigDecimal tax = tableTax(gross.subtract(inss));
        return tax.subtract(reduction(gross, tax));
    }

    private static BigDecimal tableTax(BigDecimal base) {
        BigDecimal positiveBase = base.max(BigDecimal.ZERO);
        IncomeTaxBracket bracket = INCOME_TAX_2026.stream()
                .filter(item -> item.upTo() == null || positiveBase.compareTo(item.upTo()) <= 0)
                .findFirst()
                .orElseThrow();
        return MoneyUtils.normalize(positiveBase.multiply(bracket.rate()).subtract(bracket.deduction())).max(ZERO);
    }

    /** A redução olha o rendimento tributável (o bruto), não a base, e nunca passa do imposto. */
    private static BigDecimal reduction(BigDecimal gross, BigDecimal tax) {
        if (gross.compareTo(FULL_REDUCTION_LIMIT) <= 0) {
            return tax.min(FULL_REDUCTION_MAX);
        }
        if (gross.compareTo(PARTIAL_REDUCTION_LIMIT) <= 0) {
            BigDecimal reduction = PARTIAL_REDUCTION_BASE.subtract(PARTIAL_REDUCTION_FACTOR.multiply(gross));
            return tax.min(MoneyUtils.normalize(reduction).max(ZERO));
        }
        return ZERO;
    }

    private static BigDecimal dayPay(BigDecimal salary, int days) {
        return salary.multiply(BigDecimal.valueOf(days)).divide(DAYS_IN_MONTH, MoneyUtils.SCALE, RoundingMode.HALF_EVEN);
    }

    private static BigDecimal third(BigDecimal value) {
        return value.divide(THREE, MoneyUtils.SCALE, RoundingMode.HALF_EVEN);
    }
}
