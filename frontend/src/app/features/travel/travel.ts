import { PlanningMonth, TravelGoalResponse } from '../../core/api/generated/models';
import { formatMoney } from '../../core/ui/money';
import { percent } from '../couple/settlement';

/** "1 mês", "7 meses". */
export function monthsLabel(months: number): string {
  return months === 1 ? '1 mês' : `${months} meses`;
}

/** Parte já guardada, de 0 a 1: a barra não passa de cheia quando se guarda além da meta. */
export function progressOf(goal: Pick<TravelGoalResponse, 'saved' | 'targetAmount'>): number {
  return goal.targetAmount > 0 ? Math.min(goal.saved / goal.targetAmount, 1) : 0;
}

/** Linha de situação da meta na lista. Na meta dividida, a parte de quem vê (D-190). */
export function describeProgress(
  goal: Pick<TravelGoalResponse, 'status' | 'myMonthlyAmount' | 'monthsLeft' | 'shared'>,
): string {
  if (goal.status === 'REACHED') {
    return 'Meta atingida';
  }
  if (goal.status === 'EXPIRED') {
    return 'A data da viagem passou';
  }
  const part = goal.shared ? ' (sua parte)' : '';
  if (goal.monthsLeft === 0) {
    return `Viagem neste mês: falta guardar R$ ${formatMoney(goal.myMonthlyAmount)}${part}`;
  }
  return `R$ ${formatMoney(goal.myMonthlyAmount)} por mês${part}, por ${monthsLabel(goal.monthsLeft)}`;
}

/** "Dividida com Ana" (a meta é minha) ou "Meta de Ana, dividida com você"; null se não é dividida. */
export function shareLabel(
  goal: Pick<TravelGoalResponse, 'shared' | 'mine' | 'partnerName'>,
): string | null {
  if (!goal.shared) {
    return null;
  }
  return goal.mine
    ? `Dividida com ${goal.partnerName}`
    : `Meta de ${goal.partnerName}, dividida com você`;
}

/**
 * Como a parcela se divide na meta dividida: "Metade da parcela; Ana guarda a outra" ou, quando os dois
 * aceitaram dividir pela renda, "60% da parcela, pela renda; Ana guarda o resto" (D-204).
 */
export function partLabel(goal: Pick<TravelGoalResponse, 'mySharePercent' | 'partnerName'>): string {
  const mine = goal.mySharePercent ?? 50;
  if (mine === 50) {
    return `Metade da parcela; ${goal.partnerName} guarda a outra`;
  }
  return `${percent(mine)} da parcela, pela renda; ${goal.partnerName} guarda o resto`;
}

/**
 * Quanto os outros guardaram na meta: o parceiro ou, depois de desfeito o casal, quem já foi parceiro
 * (os aportes dele continuam na meta).
 */
export function savedByOthers(goal: Pick<TravelGoalResponse, 'saved' | 'savedByMe'>): number {
  return (Math.round(goal.saved * 100) - Math.round(goal.savedByMe * 100)) / 100;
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

/** Prévia de uma meta nova dividida: metade, arredondada para cima como na API (D-190). */
export function splitInHalf(amount: number): number {
  return Math.ceil(Math.round(amount * 100) / 2) / 100;
}

function monthIndex(date: string): number {
  const [year, month] = date.split('-').map(Number);
  return year * 12 + month - 1;
}

/** Quanto as metas em andamento pedem neste mês de quem vê (a parte dele nas divididas), somado em centavos. */
export function monthlyTotal(
  goals: Pick<TravelGoalResponse, 'status' | 'myMonthlyAmount'>[],
): number {
  const cents = goals
    .filter((goal) => goal.status === 'ACTIVE')
    .reduce((sum, goal) => sum + Math.round(goal.myMonthlyAmount * 100), 0);
  return cents / 100;
}

/**
 * As parcelas das metas cabem no mês? (D-166, D-189)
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
    return (
      `Cabe na sobra do mês, mas passa do que você planeja guardar (R$ ${formatMoney(month.savingsTarget)}). ` +
      'A diferença sai do livre para gastar.'
    );
  }
  if (month.savingsTarget > 0) {
    // As parcelas saem da meta de guardar; o resto dela fica para a poupança (D-189).
    const savings = (Math.round(month.savingsTarget * 100) - Math.round(monthly * 100)) / 100;
    return (
      `Cabe no que você planeja guardar por mês (R$ ${formatMoney(month.savingsTarget)}). ` +
      `Sobram R$ ${formatMoney(savings)} para a poupança.`
    );
  }
  return `Cabe na sobra do mês (R$ ${formatMoney(month.leftover)}, renda menos gastos).`;
}
