import { addMonths } from '../../core/ui/dates';
import { BillingCycle, statementMonthFor } from '../cards/billing-cycle';

/**
 * Prévia das parcelas, com as mesmas regras do backend, para a pessoa ver o resultado antes de salvar:
 * - valor: total ÷ parcelas, truncado em centavos; a última parcela leva a sobra (InstallmentCalculator).
 * - 1ª fatura: compra antes do fechamento cai na fatura do mês; no dia ou depois, na do mês seguinte.
 *   O fechamento é N dias antes do vencimento (billing-cycle.ts, igual ao BillingCycle do backend).
 * Quem manda é o backend: a resposta do POST traz as parcelas oficiais.
 */
/** O mesmo limite do backend (Purchase.MAX_INSTALLMENTS). */
export const MAX_INSTALLMENTS = 24;

export interface InstallmentPreview {
  number: number;
  amount: number;
  statementMonth: string;
}

export function previewInstallments(
  total: number,
  count: number,
  purchaseDate: string,
  cycle: BillingCycle,
): InstallmentPreview[] {
  // Conta em centavos (inteiros): 0.1 + 0.2 não dá 0.3 em ponto flutuante.
  const totalCents = Math.round(total * 100);
  const regular = Math.floor(totalCents / count);
  const last = totalCents - regular * (count - 1);
  const first = statementMonthFor(purchaseDate, cycle);

  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    amount: (i === count - 1 ? last : regular) / 100,
    statementMonth: addMonths(first, i),
  }));
}
