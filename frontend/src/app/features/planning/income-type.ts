import { IncomeEstimate, IncomeRequest, IncomeResponse } from '../../core/api/generated/models';

/** Como a renda é informada: líquida, ou o salário bruto de CLT e o app calcula (D-170, D-172). */
export type IncomeType = NonNullable<IncomeRequest['type']>;
type Frequency = IncomeRequest['frequency'];

export interface IncomeTypeOption {
  value: IncomeType;
  label: string;
}

/** Na renda mensal: líquido ou salário bruto. */
export const MONTHLY_TYPES: IncomeTypeOption[] = [
  { value: 'NET', label: 'Líquido' },
  { value: 'GROSS_SALARY', label: 'Bruto (CLT)' },
];

/** Na renda anual: líquido, as parcelas do 13º ou as férias. */
export const YEARLY_TYPES: IncomeTypeOption[] = [
  { value: 'NET', label: 'Valor líquido' },
  { value: 'THIRTEENTH_FIRST', label: '13º, 1ª parcela' },
  { value: 'THIRTEENTH_SECOND', label: '13º, 2ª parcela' },
  { value: 'THIRTEENTH_SINGLE', label: '13º, parcela única' },
  { value: 'VACATION', label: 'Férias' },
];

/** Mês em que costuma entrar: 1ª parcela até 30 de novembro, 2ª até 20 de dezembro. */
export const DEFAULT_PAYMENT_MONTH: Partial<Record<IncomeType, number>> = {
  THIRTEENTH_FIRST: 11,
  THIRTEENTH_SECOND: 12,
  THIRTEENTH_SINGLE: 11,
};

/** Nome sugerido quando o campo ainda está vazio. */
export const DEFAULT_NAME: Partial<Record<IncomeType, string>> = {
  THIRTEENTH_FIRST: '13º, 1ª parcela',
  THIRTEENTH_SECOND: '13º, 2ª parcela',
  THIRTEENTH_SINGLE: '13º salário',
  VACATION: 'Férias',
};

/** As mesmas regras da API: salário bruto só mensal; 13º e férias só anuais. */
export function typeFitsFrequency(type: IncomeType, frequency: Frequency): boolean {
  if (type === 'NET') {
    return true;
  }
  return type === 'GROSS_SALARY' ? frequency === 'MONTHLY' : frequency === 'YEARLY';
}

/** O que a prévia pede à API (GET /incomes/estimate). */
export interface EstimateParams {
  type: IncomeType;
  salary: number;
  vacationDays?: number;
  soldVacationDays?: number;
}

/** Os dias de férias: de 5 a 30, até 10 vendidos, e os dois somam no máximo 30. */
export function validVacationDays(days: number | null, sold: number | null): boolean {
  const soldDays = sold ?? 0;
  return days !== null && days >= 5 && days <= 30 && soldDays >= 0 && soldDays <= 10 && days + soldDays <= 30;
}

/** Parâmetros da prévia; null quando não há conta a fazer (líquido, sem salário ou dias inválidos). */
export function estimateParams(
  type: IncomeType,
  frequency: Frequency,
  salary: number | null,
  vacationDays: number | null,
  soldVacationDays: number | null,
): EstimateParams | null {
  if (type === 'NET' || !typeFitsFrequency(type, frequency) || !salary || salary <= 0) {
    return null;
  }
  if (type !== 'VACATION') {
    return { type, salary };
  }
  if (!validVacationDays(vacationDays, soldVacationDays)) {
    return null;
  }
  return { type, salary, vacationDays: vacationDays!, soldVacationDays: soldVacationDays ?? 0 };
}

export interface EstimateLine {
  label: string;
  value: number;
  sign: '' | '+' | '−';
}

/** A conta mostrada embaixo do salário: linhas, total e uma nota sobre o que ela não considera. */
export interface EstimateView {
  lines: EstimateLine[];
  totalLabel: string;
  total: number;
  note: string;
}

const TAX_NOTE = 'Tabelas de 2026, sem dependentes nem outros descontos do contracheque.';

export function estimateView(params: EstimateParams, estimate: IncomeEstimate): EstimateView {
  const taxes: EstimateLine[] = [
    { label: 'INSS', value: estimate.inss, sign: '−' },
    { label: 'Imposto de renda', value: estimate.incomeTax, sign: '−' },
  ];
  switch (params.type) {
    case 'THIRTEENTH_FIRST':
      return {
        lines: [{ label: 'Metade do 13º', value: estimate.grossAmount, sign: '' }],
        totalLabel: 'Entra na 1ª parcela',
        total: estimate.netAmount,
        note: 'Sem desconto: o INSS e o IR do 13º inteiro saem na 2ª parcela.',
      };
    case 'THIRTEENTH_SECOND':
      return {
        lines: [
          { label: 'A outra metade do 13º', value: estimate.grossAmount, sign: '' },
          { label: 'INSS do 13º inteiro', value: estimate.inss, sign: '−' },
          { label: 'IR do 13º inteiro', value: estimate.incomeTax, sign: '−' },
        ],
        totalLabel: 'Entra na 2ª parcela',
        total: estimate.netAmount,
        note: `O IR do 13º é calculado à parte do salário. ${TAX_NOTE}`,
      };
    case 'THIRTEENTH_SINGLE':
      return {
        lines: [{ label: '13º inteiro', value: estimate.grossAmount, sign: '' }, ...taxes],
        totalLabel: 'Líquido do 13º',
        total: estimate.netAmount,
        note: `O IR do 13º é calculado à parte do salário. ${TAX_NOTE}`,
      };
    case 'VACATION':
      return vacationView(params, estimate);
    default:
      return { lines: taxes, totalLabel: 'Líquido estimado', total: estimate.netAmount, note: TAX_NOTE };
  }
}

function vacationView(params: EstimateParams, estimate: IncomeEstimate): EstimateView {
  const sold = params.soldVacationDays ?? 0;
  const lines: EstimateLine[] = [
    { label: `Terço de ${params.vacationDays} dias de férias`, value: estimate.vacationBonus ?? 0, sign: '+' },
  ];
  if (sold > 0) {
    lines.push({ label: `Abono de ${sold} dias vendidos`, value: estimate.vacationAllowance ?? 0, sign: '+' });
  }
  lines.push({ label: 'INSS a mais', value: estimate.inss, sign: '−' });
  // O IR das férias é calculado à parte do salário: o mês pode pagar menos que o normal.
  if (estimate.incomeTax < 0) {
    lines.push({ label: 'IR do mês fica menor', value: -estimate.incomeTax, sign: '+' });
  } else {
    lines.push({ label: 'IR a mais', value: estimate.incomeTax, sign: '−' });
  }
  return {
    lines,
    totalLabel: 'A mais no mês das férias',
    total: estimate.netAmount,
    note:
      'O salário dos dias de descanso continua no salário do mês. O abono não tem INSS nem IR. ' +
      `Considera as férias dentro do mês. ${TAX_NOTE}`,
  };
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** A linha de baixo na lista de rendas; null na renda líquida. */
export function describeIncomeType(
  income: Pick<IncomeResponse, 'type' | 'amount' | 'vacationDays' | 'soldVacationDays'>,
): string | null {
  const salary = `salário de ${currency.format(income.amount)}`;
  switch (income.type) {
    case 'GROSS_SALARY':
      return `Líquido do bruto de ${currency.format(income.amount)}`;
    case 'THIRTEENTH_FIRST':
      return `1ª parcela do 13º · ${salary}`;
    case 'THIRTEENTH_SECOND':
      return `2ª parcela do 13º · ${salary}`;
    case 'THIRTEENTH_SINGLE':
      return `13º em parcela única · ${salary}`;
    case 'VACATION': {
      const sold = income.soldVacationDays ? ` + ${income.soldVacationDays} vendidos` : '';
      return `Férias de ${income.vacationDays} dias${sold} · ${salary}`;
    }
    default:
      return null;
  }
}
