/** Data de hoje no fuso do aparelho, no formato da API ("2026-12-03"). toISOString() usaria UTC. */
export function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Soma (ou subtrai, com n negativo) meses de um mês no formato "2027-01". */
export function addMonths(yearMonth: string, months: number): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Mês atual no fuso do aparelho ("2026-12"). */
export function currentMonth(): string {
  return today().slice(0, 7);
}
