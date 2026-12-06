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
type Period = Schedule & Pick<FixedExpenseResponse, 'startMonth' | 'endMonth'>;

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

/**
 * Se a conta cai no mês ("2027-03"). Mesma regra do FixedExpense.occursIn do backend:
 * dentro do período (início e fim inclusive) e, se for anual, só no mês do vencimento.
 */
export function occursIn(expense: Period, month: string): boolean {
  if (month < expense.startMonth || (expense.endMonth && month > expense.endMonth)) {
    return false;
  }
  return expense.frequency === 'MONTHLY' || expense.dueMonth === Number(month.slice(5, 7));
}

/** Data da cobrança no mês. Dia 31 em fevereiro vira o último dia, como no backend. */
export function chargeDateIn(expense: Pick<FixedExpenseResponse, 'dueDay'>, month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return `${month}-${String(Math.min(expense.dueDay, lastDay)).padStart(2, '0')}`;
}
