import { FixedExpenseResponse } from '../../core/api/generated/models';

export const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

type Schedule = Pick<FixedExpenseResponse, 'frequency' | 'dueDay' | 'dueMonth'>;

/** "Todo mês, dia 10" ou "Todo ano em março, dia 10". */
export function describeSchedule(expense: Schedule): string {
  if (expense.frequency === 'YEARLY' && expense.dueMonth) {
    return `Todo ano em ${MONTH_NAMES[expense.dueMonth - 1]}, dia ${expense.dueDay}`;
  }
  return `Todo mês, dia ${expense.dueDay}`;
}

/** Encerrada: o mês final já passou. Meses "2026-12" comparam certo como texto. */
export function isEnded(expense: Pick<FixedExpenseResponse, 'endMonth'>, currentMonth: string): boolean {
  return !!expense.endMonth && expense.endMonth < currentMonth;
}
