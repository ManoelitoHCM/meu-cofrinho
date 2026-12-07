import { PlanningMonth, TravelGoalResponse } from '../../core/api/generated/models';
import { formatMoney } from '../../core/ui/money';

/** "1 mês", "7 meses". */
export function monthsLabel(months: number): string {
  return months === 1 ? '1 mês' : `${months} meses`;
}

/** Parte já guardada, de 0 a 1: a barra não passa de cheia quando se guarda além da meta. */
export function progressOf(goal: Pick<TravelGoalResponse, 'saved' | 'targetAmount'>): number {
  return goal.targetAmount > 0 ? Math.min(goal.saved / goal.targetAmount, 1) : 0;
}

/** Linha de situação da meta na lista. */
export function describeProgress(
  goal: Pick<TravelGoalResponse, 'status' | 'monthlyAmount' | 'monthsLeft'>,
): string {
  if (goal.status === 'REACHED') {
    return 'Meta atingida';
  }
  if (goal.status === 'EXPIRED') {
    return 'A data da viagem passou';
  }
  if (goal.monthsLeft === 0) {
    return `Viagem neste mês: falta guardar R$ ${formatMoney(goal.monthlyAmount)}`;
  }
  return `R$ ${formatMoney(goal.monthlyAmount)} por mês, por ${monthsLabel(goal.monthsLeft)}`;
}

/**
 * Prévia da parcela de uma meta nova, sem aportes. Mesma regra do TravelGoalCalculator (D-165):
 * meses do atual até o anterior ao da viagem, e o valor arredondado para cima no centavo.
 * Datas no formato da API ("2027-07-15").
 */
export function previewMonthly(
  target: number | null,
  travelDate: string,
  today: string,
): { monthsLeft: number; monthly: number } | null {
  if (!target || target <= 0 || !travelDate || travelDate < today) {
    return null;
  }
  const monthsLeft = Math.max(0, monthIndex(travelDate) - monthIndex(today));
  // Em centavos, para o arredondamento não sofrer com o ponto flutuante.
  const cents = Math.round(target * 100);
  return { monthsLeft, monthly: Math.ceil(cents / Math.max(1, monthsLeft)) / 100 };
}

function monthIndex(date: string): number {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + month - 1;
}

/** Quanto as metas em andamento pedem neste mês, somado em centavos. */
export function monthlyTotal(goals: Pick<TravelGoalResponse, 'status' | 'monthlyAmount'>[]): number {
  const cents = goals
    .filter((goal) => goal.status === 'ACTIVE')
    .reduce((sum, goal) => sum + Math.round(goal.monthlyAmount * 100), 0);
  return cents / 100;
}

/**
 * As parcelas das metas cabem no mês? (D-166)
 * - fits: cabem no que a pessoa planeja guardar ou, sem meta de guardar, na sobra do mês;
 * - over-goal: cabem na sobra, mas passam da meta de guardar;
 * - over-leftover: passam da sobra (renda menos gastos);
 * - no-income: sem renda cadastrada, não há com o que comparar.
 */
export type PlanFit = 'fits' | 'over-goal' | 'over-leftover' | 'no-income';

type PlanMonth = Pick<PlanningMonth, 'income' | 'leftover' | 'savingsTarget'>;

export function planFit(monthly: number, month: PlanMonth | undefined): PlanFit {
  if (!month || month.income <= 0) {
    return 'no-income';
  }
  if (monthly > month.leftover) {
    return 'over-leftover';
  }
  return month.savingsTarget > 0 && monthly > month.savingsTarget ? 'over-goal' : 'fits';
}

export const PLAN_FIT_COLORS: Record<PlanFit, string> = {
  fits: 'success',
  'over-goal': 'warning',
  'over-leftover': 'danger',
  'no-income': 'medium',
};

/** A frase que explica a comparação, com os valores do mês. */
export function planFitMessage(monthly: number, month: PlanMonth | undefined): string {
  const fit = planFit(monthly, month);
  if (fit === 'no-income' || !month) {
    return 'Cadastre sua renda no Planejamento para ver se as parcelas cabem no mês.';
  }
  if (fit === 'over-leftover') {
    return `Faltam R$ ${formatMoney(monthly - month.leftover)} no mês para as parcelas caberem na sobra (renda menos gastos).`;
  }
  if (fit === 'over-goal') {
    return `Cabe na sobra do mês, mas passa do que você planeja guardar (R$ ${formatMoney(month.savingsTarget)}).`;
  }
  if (month.savingsTarget > 0) {
    return `Cabe no que você planeja guardar por mês (R$ ${formatMoney(month.savingsTarget)}).`;
  }
  return `Cabe na sobra do mês (R$ ${formatMoney(month.leftover)}, renda menos gastos).`;
}
