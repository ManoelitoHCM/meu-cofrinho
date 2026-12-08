import { formatMoney } from '../../core/ui/money';
import { BillingCycle } from '../cards/billing-cycle';
import { InstallmentPreview, previewInstallments } from '../purchases/installments';

/**
 * "Cabe no cartão?" (D-199): simula uma compra parcelada antes de comprar, sem gravar nada.
 * Cada parcela é somada à fatura do cartão no mês dela (pela projeção) e tirada da sobra do
 * planejamento daquele mês. A compra inteira tem de caber no limite disponível hoje.
 */

/** A fatura do cartão num mês, pela projeção: o total e o teto (null sem teto). */
export interface CardMonth {
  total: number;
  budget: number | null;
}

/** Do planejamento: o que sobra no mês (renda menos gastos) e o livre depois de guardar. */
export interface PlannedMonth {
  leftover: number;
  freeToSpend: number;
}

export interface PurchaseCheckInput {
  total: number;
  installmentCount: number;
  purchaseDate: string;
  card: BillingCycle & { monthlyBudget?: number | null };
  /** Limite disponível do cartão hoje. */
  availableLimit: number;
  /** Fatura do cartão em cada mês ("2027-03"), pela projeção. Mês ausente: nada lançado. */
  cardMonths: Map<string, CardMonth>;
  /** Planejamento de cada mês; null quando a pessoa não cadastrou renda. */
  plannedMonths: Map<string, PlannedMonth> | null;
}

/**
 * Situação de cada mês com a parcela (vale a mais grave):
 * - ok: cabe no teto e no planejamento;
 * - overBudget: a fatura passa do teto do cartão;
 * - eatsSavings: sobra dinheiro, mas não o bastante para guardar tudo o que planeja;
 * - short: os gastos passam da renda.
 */
export type MonthStatus = 'ok' | 'overBudget' | 'eatsSavings' | 'short';

export interface MonthCheck {
  month: string;
  installment: number;
  invoiceAfter: number;
  budget: number | null;
  /** Livre para gastar depois da parcela; null sem planejamento para o mês. */
  freeAfter: number | null;
  status: MonthStatus;
}

export type Verdict = 'fits' | 'tight' | 'doesNotFit';

export interface PurchaseCheck {
  installments: InstallmentPreview[];
  months: MonthCheck[];
  fitsLimit: boolean;
  /** Quanto falta no limite (zero se cabe). */
  missingLimit: number;
  verdict: Verdict;
  /** As frases do resultado, da mais grave para a mais leve. */
  reasons: string[];
}

export function checkPurchase(input: PurchaseCheckInput): PurchaseCheck {
  const installments = previewInstallments(
    input.total,
    input.installmentCount,
    input.purchaseDate,
    input.card,
  );
  const months = installments.map((installment) => checkMonth(installment, input));

  const missingLimit = Math.max(0, cents(input.total) - cents(input.availableLimit)) / 100;
  const fitsLimit = missingLimit === 0;
  const count = (status: MonthStatus) => months.filter((m) => m.status === status).length;
  const short = count('short');
  const eatsSavings = count('eatsSavings');
  const overBudget = months.filter((m) => m.budget !== null && m.invoiceAfter > m.budget).length;

  const reasons: string[] = [];
  if (!fitsLimit) {
    reasons.push(`Falta R$ ${formatMoney(missingLimit)} de limite no cartão.`);
  }
  if (short) {
    reasons.push(`Em ${monthsLabel(short)}, os gastos passam da renda.`);
  }
  if (eatsSavings) {
    reasons.push(`Em ${monthsLabel(eatsSavings)}, tira dinheiro do que você planeja guardar.`);
  }
  if (overBudget) {
    reasons.push(`Em ${monthsLabel(overBudget)}, a fatura passa do teto do cartão.`);
  }
  if (input.plannedMonths === null) {
    reasons.push('Cadastre sua renda em Planejar para saber se cabe no orçamento.');
  }

  let verdict: Verdict = 'fits';
  if (!fitsLimit || short) {
    verdict = 'doesNotFit';
  } else if (eatsSavings || overBudget) {
    verdict = 'tight';
  }
  return { installments, months, fitsLimit, missingLimit, verdict, reasons };
}

function checkMonth(installment: InstallmentPreview, input: PurchaseCheckInput): MonthCheck {
  const current = input.cardMonths.get(installment.statementMonth);
  const invoiceAfter = (cents(current?.total ?? 0) + cents(installment.amount)) / 100;
  // Mês sem nada lançado não vem na projeção: o teto é o do cadastro do cartão.
  const budget = current ? current.budget : (input.card.monthlyBudget ?? null);
  const planned = input.plannedMonths?.get(installment.statementMonth);

  let status: MonthStatus = 'ok';
  let freeAfter: number | null = null;
  if (planned) {
    freeAfter = (cents(planned.freeToSpend) - cents(installment.amount)) / 100;
    const leftoverAfter = cents(planned.leftover) - cents(installment.amount);
    if (leftoverAfter < 0) {
      status = 'short';
    } else if (freeAfter < 0) {
      status = 'eatsSavings';
    }
  }
  if (status === 'ok' && budget !== null && invoiceAfter > budget) {
    status = 'overBudget';
  }
  return {
    month: installment.statementMonth,
    installment: installment.amount,
    invoiceAfter,
    budget,
    freeAfter,
    status,
  };
}

function cents(value: number): number {
  return Math.round(value * 100);
}

/** "1 mês" ou "3 meses". */
function monthsLabel(count: number): string {
  return count === 1 ? '1 mês' : `${count} meses`;
}
