/**
 * Prévia das parcelas, com as mesmas regras do backend, para a pessoa ver o resultado antes de salvar:
 * - valor: total ÷ parcelas, truncado em centavos; a última parcela leva a sobra (InstallmentCalculator).
 * - 1ª fatura: compra antes do dia de fechamento cai na fatura do mês; no dia ou depois, na do mês
 *   seguinte (BillingCycle.statementMonthFor). Fechamento no dia 31 vira o último dia em meses curtos.
 * Quem manda é o backend: a resposta do POST traz as parcelas oficiais.
 */
export interface InstallmentPreview {
  number: number;
  amount: number;
  statementMonth: string;
}

export function previewInstallments(
  total: number,
  count: number,
  purchaseDate: string,
  closingDay: number,
): InstallmentPreview[] {
  // Conta em centavos (inteiros): 0.1 + 0.2 não dá 0.3 em ponto flutuante.
  const totalCents = Math.round(total * 100);
  const regular = Math.floor(totalCents / count);
  const last = totalCents - regular * (count - 1);
  const first = firstStatementMonth(purchaseDate, closingDay);

  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    amount: (i === count - 1 ? last : regular) / 100,
    statementMonth: addMonths(first, i),
  }));
}

export function firstStatementMonth(purchaseDate: string, closingDay: number): string {
  const [year, month, day] = purchaseDate.split('-').map(Number);
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const closingDate = Math.min(closingDay, lastDayOfMonth);
  const statement = toMonth(year, month);
  return day < closingDate ? statement : addMonths(statement, 1);
}

function addMonths(yearMonth: string, months: number): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  return toMonth(Math.floor(index / 12), (index % 12) + 1);
}

function toMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}
