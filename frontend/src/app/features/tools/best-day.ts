import { addMonths, daysBetween } from '../../core/ui/dates';
import { BillingCycle, closingDateOf, dueDateOf, statementMonthFor } from '../cards/billing-cycle';

/** Um cartão como a calculadora pública recebe: só o ciclo, digitado pela pessoa. */
export interface CardCycle extends BillingCycle {
  name: string;
}

export interface BestDay {
  name: string;
  /** Vencimento da fatura em que entra uma compra feita hoje. */
  dueDate: string;
  /** Dias corridos de hoje até esse vencimento: o prazo para pagar. */
  daysToPay: number;
  /**
   * Melhor dia de compra: o dia do fechamento, quando a compra já cai na fatura seguinte e o prazo é
   * o maior possível. Hoje, se hoje é o dia; senão o próximo.
   */
  bestDay: string;
}

/** Prazo de uma compra feita hoje e o próximo melhor dia, pela regra de fatura do app (D-156). */
export function bestDayOf(today: string, card: CardCycle): BestDay {
  const dueDate = dueDateOf(statementMonthFor(today, card), card);
  const month = today.slice(0, 7);
  const closingThisMonth = closingDateOf(month, card);
  const bestDay =
    today <= closingThisMonth ? closingThisMonth : closingDateOf(addMonths(month, 1), card);
  return { name: card.name, dueDate, daysToPay: daysBetween(today, dueDate), bestDay };
}

/** Do maior prazo para o menor. Empate fica na ordem em que a pessoa digitou (o sort é estável). */
export function rankByDaysToPay(today: string, cards: CardCycle[]): BestDay[] {
  return cards.map((card) => bestDayOf(today, card)).sort((a, b) => b.daysToPay - a.daysToPay);
}
