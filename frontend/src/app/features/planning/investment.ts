/**
 * Simulador de juros compostos (D-163). Estimativa: sem imposto de renda nem inflação, com a taxa
 * que a pessoa digitar. Roda só no aparelho: nada é guardado, então não precisa de BigDecimal na API;
 * os centavos são arredondados no fim de cada resultado.
 */

export interface InvestmentInput {
  /** Valor que já está investido no começo. */
  initial: number;
  /** Aporte no fim de cada mês. */
  monthly: number;
  /** Rendimento ao ano, em % (ex.: 12 = 12% a.a.). */
  annualRate: number;
  months: number;
}

/** Situação ao fim de cada ano (e no último mês, se o prazo não fechar o ano). */
export interface InvestmentPoint {
  month: number;
  invested: number;
  balance: number;
}

export interface InvestmentResult {
  invested: number;
  interest: number;
  balance: number;
  /** Taxa equivalente ao mês, em %. */
  monthlyRate: number;
  points: InvestmentPoint[];
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Taxa ao ano → taxa equivalente ao mês, em %: (1 + a)^(1/12) − 1.
 * 12% ao ano dá 0,9489% ao mês, não 1%: com juros compostos, 1% ao mês dá 12,68% ao ano.
 */
export function monthlyRateOf(annualRate: number): number {
  return (Math.pow(1 + annualRate / 100, 1 / 12) - 1) * 100;
}

export function simulateInvestment(input: InvestmentInput): InvestmentResult {
  const monthlyRate = monthlyRateOf(input.annualRate);
  const rate = monthlyRate / 100;
  const points: InvestmentPoint[] = [];
  let balance = input.initial;

  for (let month = 1; month <= input.months; month++) {
    // Rende o mês e depois entra o aporte (aporte no fim do mês).
    balance = balance * (1 + rate) + input.monthly;
    if (month % 12 === 0 || month === input.months) {
      points.push({ month, invested: round(input.initial + input.monthly * month), balance: round(balance) });
    }
  }

  const invested = round(input.initial + input.monthly * input.months);
  const finalBalance = round(balance);
  return { invested, interest: round(finalBalance - invested), balance: finalBalance, monthlyRate, points };
}
