import { PurchaseRequest, PurchaseSummaryResponse } from '../../core/api/generated/models';
import { addMonths } from '../../core/ui/dates';
import { BillingCycle, statementMonthFor } from '../cards/billing-cycle';
import { StatementLine } from './statement-parser';

/**
 * O que cada linha da fatura vira no app (D-205). A compra parcelada vira a compra inteira, com todas
 * as parcelas: assim as próximas aparecem na projeção. Nas faturas seguintes, a mesma compra aparece
 * de novo ("3/10") e é reconhecida como já lançada.
 */

/** Uma linha lida e a chave dela (Idempotency-Key: a mesma se a importação for tentada de novo). */
export type ImportLine = StatementLine & { key: string };

export interface PlannedPurchase {
  line: ImportLine;
  request: Omit<PurchaseRequest, 'cardId'>;
  /** Fatura da primeira parcela. */
  firstStatementMonth: string;
  /** Uma compra igual já está no cartão: começa desmarcada. */
  duplicate: boolean;
  /** Algo impede importar a linha (ex.: mais parcelas do que o app aceita). */
  problem: string | null;
}

export type ExistingPurchase = Pick<
  PurchaseSummaryResponse,
  'installmentCount' | 'totalAmount' | 'firstStatementMonth'
>;

/** O mesmo limite do backend (Purchase.MAX_INSTALLMENTS). */
export const MAX_INSTALLMENTS = 24;

/**
 * A fatura que o arquivo traz: a mais comum entre as compras à vista e as primeiras parcelas (as outras
 * parcelas podem vir com a data da compra original, meses antes).
 */
export function guessStatementMonth(lines: StatementLine[], cycle: BillingCycle): string | null {
  const simple = lines.filter((line) => !line.installment || line.installment.current === 1);
  const counts = new Map<string, number>();
  for (const line of simple.length ? simple : lines) {
    const month = statementMonthFor(line.date, cycle);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [month, count] of counts) {
    if (
      best === null ||
      count > counts.get(best)! ||
      (count === counts.get(best) && month > best)
    ) {
      best = month;
    }
  }
  return best;
}

/**
 * Cada linha como pedido de compra. statementMonth é a fatura do arquivo: nela entra a parcela que a
 * linha traz. existing são as compras do cartão, para reconhecer as já lançadas.
 */
export function planImport(
  lines: ImportLine[],
  cycle: BillingCycle,
  statementMonth: string,
  existing: ExistingPurchase[],
): PlannedPurchase[] {
  // Cada compra que já existe só reconhece uma linha: duas idas ao mesmo café no mesmo dia são duas compras.
  const pool = [...existing];
  return lines.map((line) => {
    const count = line.installment?.total ?? 1;
    const totalAmount = Math.round(line.amount * count * 100) / 100;
    const purchaseDate = firstInstallmentDate(line, cycle, statementMonth);
    const firstStatementMonth = statementMonthFor(purchaseDate, cycle);
    const match = pool.findIndex(
      (purchase) =>
        purchase.installmentCount === count &&
        purchase.firstStatementMonth === firstStatementMonth &&
        // O banco põe os centavos que sobram numa parcela; o total pode diferir em um centavo por parcela.
        Math.abs(purchase.totalAmount - totalAmount) <= count * 0.01 + 0.001,
    );
    if (match >= 0) {
      pool.splice(match, 1);
    }
    return {
      line,
      request: {
        description: line.description,
        totalAmount,
        installmentCount: count,
        purchaseDate,
      },
      firstStatementMonth,
      duplicate: match >= 0,
      problem:
        count > MAX_INSTALLMENTS ? `Mais de ${MAX_INSTALLMENTS} parcelas: lance à mão.` : null,
    };
  });
}

/**
 * Data da compra para a parcela da linha cair na fatura do arquivo. Há bancos que mostram a data da
 * compra original ("2/10" com a data de meses atrás) e bancos que mostram a data do lançamento (a do
 * mês da fatura). No segundo caso, a data volta os meses das parcelas anteriores.
 */
function firstInstallmentDate(
  line: StatementLine,
  cycle: BillingCycle,
  statementMonth: string,
): string {
  const current = line.installment?.current ?? 1;
  if (current === 1) {
    return line.date;
  }
  const firstMonth = addMonths(statementMonth, -(current - 1));
  return statementMonthFor(line.date, cycle) === firstMonth
    ? line.date
    : shiftDate(line.date, -(current - 1));
}

/** "2026-03-31" − 1 mês → "2026-02-28". */
export function shiftDate(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const shifted = `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, '0')}`;
  return `${shifted}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}
