/** Data de hoje no fuso do aparelho, no formato da API ("2026-12-03"). toISOString() usaria UTC. */
export function today(now = new Date()): string {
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

/** Dias corridos entre duas datas "2026-12-07" (negativo se `to` vem antes). Em UTC, sem horário de verão. */
export function daysBetween(from: string, to: string): number {
  const utc = (date: string) => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Soma (ou subtrai) dias corridos de uma data "2026-12-07". */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
