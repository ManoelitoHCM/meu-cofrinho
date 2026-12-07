import { IncomeResponse, PlanningMonth, SavingsGoalResponse } from '../../core/api/generated/models';
import { formatMoney } from '../../core/ui/money';
import { MONTH_NAMES } from '../fixed-expenses/fixed-expense-schedule';

/** "Todo mês" ou "Todo ano em dezembro". */
export function describeIncome(income: Pick<IncomeResponse, 'frequency' | 'paymentMonth'>): string {
  if (income.frequency === 'YEARLY' && income.paymentMonth) {
    return `Todo ano em ${MONTH_NAMES[income.paymentMonth - 1]}`;
  }
  return 'Todo mês';
}

const percentFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** "10% da renda" ou "R$ 800,00 por mês". */
export function describeGoal(goal: SavingsGoalResponse): string {
  if (goal.mode === 'PERCENT') {
    return `${percentFormatter.format(goal.value)}% da renda`;
  }
  return `R$ ${formatMoney(goal.value)} por mês`;
}

/**
 * Situação do mês:
 * - ok: sobra depois de guardar o que a meta pede;
 * - short: sobra, mas não o bastante para guardar tudo;
 * - negative: os gastos já passam da renda.
 */
export type MonthHealth = 'ok' | 'short' | 'negative';

export function monthHealth(month: Pick<PlanningMonth, 'leftover' | 'freeToSpend'>): MonthHealth {
  if (month.leftover < 0) {
    return 'negative';
  }
  return month.freeToSpend < 0 ? 'short' : 'ok';
}

/** Cor do Ionic para cada situação. */
export const HEALTH_COLORS: Record<MonthHealth, string> = {
  ok: 'success',
  short: 'warning',
  negative: 'danger',
};
