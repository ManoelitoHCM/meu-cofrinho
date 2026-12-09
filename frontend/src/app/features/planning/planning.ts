import {
  IncomeResponse,
  PlanningMonth,
  PlanningResponse,
  PlanningTravelGoal,
  SavingsGoalResponse,
} from '../../core/api/generated/models';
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

/** O que guardar no mês: as parcelas das viagens mais a poupança, somadas em centavos. */
export function toSave(month: Pick<PlanningMonth, 'travelSavings' | 'generalSavings'>): number {
  return (Math.round(month.travelSavings * 100) + Math.round(month.generalSavings * 100)) / 100;
}

/** O saldo da conta no começo do mês, em centavos; null se a pessoa não informou o saldo inicial (D-233). */
export function balanceAtStart(month: Pick<PlanningMonth, 'estimatedBalance' | 'freeToSpend'>): number | null {
  const atEnd = month.estimatedBalance ?? null;
  return atEnd === null ? null : (Math.round(atEnd * 100) - Math.round(month.freeToSpend * 100)) / 100;
}

/** O primeiro mês ("AAAA-MM") em que o saldo estimado fica abaixo de zero, ou null se nenhum. */
export function firstNegativeMonth(months: Pick<PlanningMonth, 'month' | 'estimatedBalance'>[]): string | null {
  return months.find((month) => (month.estimatedBalance ?? 0) < 0)?.month ?? null;
}

/** As metas de viagem que pedem parcela no mês ("AAAA-MM"): até o mês antes da viagem. */
export function travelGoalsIn(goals: PlanningTravelGoal[], month: string): PlanningTravelGoal[] {
  return goals.filter((goal) => goal.lastMonth >= month);
}

/**
 * Quanto as viagens pedem além da meta de guardar (zero se cabem nela, ou se não há meta).
 * Essa diferença sai do livre para gastar (D-189).
 */
export function travelBeyondGoal(
  month: Pick<PlanningMonth, 'savingsTarget' | 'travelSavings'>,
): number {
  if (month.savingsTarget <= 0) {
    return 0;
  }
  const cents = Math.round(month.travelSavings * 100) - Math.round(month.savingsTarget * 100);
  return Math.max(0, cents) / 100;
}

/** O que guardar em cada mês ("AAAA-MM" → valor), para somar aos gastos da projeção (D-198). */
export function savingsByMonth(months: PlanningMonth[]): Map<string, number> {
  return new Map(months.map((month) => [month.month, toSave(month)]));
}

/** Uma linha do que guardar no mês: uma viagem ou a poupança. */
export interface SavingLine {
  label: string;
  detail: string;
  amount: number;
}

/**
 * O que o planejamento separa no mês, linha a linha: as parcelas das viagens e a poupança
 * (D-189). Vazio para mês fora do planejamento (passado, ou além dos meses pedidos).
 */
export function savingLines(
  planning: Pick<PlanningResponse, 'travelGoals' | 'months'>,
  month: string,
): SavingLine[] {
  const planned = planning.months.find((m) => m.month === month);
  if (!planned) {
    return [];
  }
  const lines: SavingLine[] = travelGoalsIn(planning.travelGoals, month).map((goal) => ({
    label: goal.name,
    detail: goal.shared ? 'Meta de viagem · sua parte' : 'Meta de viagem',
    amount: goal.monthlyAmount,
  }));
  if (planned.generalSavings > 0) {
    lines.push({
      label: 'Poupança',
      detail: 'O resto da meta de guardar',
      amount: planned.generalSavings,
    });
  }
  return lines;
}
