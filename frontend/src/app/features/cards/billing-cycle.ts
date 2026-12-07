/**
 * Ciclo de fatura, com as mesmas regras do BillingCycle do backend (D-156):
 * o vencimento é um dia fixo e a fatura fecha N dias corridos antes dele. Por isso o dia do
 * fechamento muda com o tamanho do mês (vence dia 5, 7 dias antes: fecha 26/02, 29/03, 28/04).
 * A fatura é identificada pelo mês em que fecha ("2027-03").
 */
export interface BillingCycle {
  dueDay: number;
  closingDaysBeforeDue: number;
}

/** Fatura em que entra uma compra feita na data ("2027-02-26" → "2027-03"). */
export function statementMonthFor(date: string, cycle: BillingCycle): string {
  const month = date.slice(0, 7);
  return date < closingDateOf(month, cycle) ? month : shiftMonth(month, 1);
}

/**
 * Fechamento que cai no mês: N dias antes do vencimento do próprio mês ou, se essa data cair no mês
 * anterior (vencimento no começo do mês), N dias antes do vencimento do mês seguinte.
 */
export function closingDateOf(month: string, cycle: BillingCycle): string {
  const closing = minusDays(dueDateIn(month, cycle.dueDay), cycle.closingDaysBeforeDue);
  if (closing.startsWith(month)) {
    return closing;
  }
  return minusDays(dueDateIn(shiftMonth(month, 1), cycle.dueDay), cycle.closingDaysBeforeDue);
}

export function dueDateOf(month: string, cycle: BillingCycle): string {
  return minusDays(closingDateOf(month, cycle), -cycle.closingDaysBeforeDue);
}

/** Vencimento no mês; dia 31 em fevereiro cai no último dia. */
function dueDateIn(month: string, dueDay: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return `${month}-${String(Math.min(dueDay, lastDay)).padStart(2, '0')}`;
}

/** Conta em UTC: sem horário de verão nem fuso, um dia é sempre um dia. */
function minusDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

function shiftMonth(month: string, months: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const index = year * 12 + (monthNumber - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}
