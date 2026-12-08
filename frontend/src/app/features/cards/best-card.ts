import { CardResponse, InvoiceResponse } from '../../core/api/generated/models';
import { daysBetween } from '../../core/ui/dates';
import { dueDateOf, statementMonthFor } from './billing-cycle';

/**
 * Melhor cartão para comprar hoje (D-200). A compra de hoje cai na fatura aberta de cada cartão
 * e só é paga no vencimento dela: quem acabou de fechar dá uns 40 dias; quem fecha amanhã, uma
 * semana. Ganha o cartão com mais prazo entre os que ainda têm espaço no teto e no limite.
 */
export interface CardToday {
  cardId: string;
  cardName: string;
  /** Vencimento da fatura que recebe as compras de hoje. */
  dueDate: string;
  /** Quanto ainda cabe no teto do mês; null quando o cartão não tem teto. */
  budgetRemaining: number | null;
  availableLimit: number;
}

export interface RankedCard extends CardToday {
  /** Dias de hoje até o vencimento. */
  daysToPay: number;
  /** Quanto dá para gastar sem passar do teto nem do limite. */
  room: number;
}

/** O que a fatura aberta (`GET /cards/{id}/invoices/current`) diz sobre comprar hoje. */
export function cardToday(invoice: InvoiceResponse): CardToday {
  return {
    cardId: invoice.cardId,
    cardName: invoice.cardName,
    dueDate: invoice.dueDate,
    budgetRemaining: invoice.budget?.remaining ?? null,
    availableLimit: invoice.limit.available,
  };
}

/**
 * Do melhor para o pior: primeiro os que têm espaço, pelo prazo mais longo; no empate, o que
 * tem mais espaço; por fim, pelo nome.
 */
export function rankCards(cards: CardToday[], today: string): RankedCard[] {
  return cards
    .map((card) => ({ ...card, daysToPay: daysBetween(today, card.dueDate), room: roomOf(card) }))
    .sort(
      (a, b) =>
        Number(b.room > 0) - Number(a.room > 0) ||
        b.daysToPay - a.daysToPay ||
        b.room - a.room ||
        a.cardName.localeCompare(b.cardName, 'pt-BR'),
    );
}

/** Por que um cartão está sem espaço hoje. */
export function noRoomReason(card: CardToday): string {
  return card.availableLimit <= 0 ? 'Sem limite' : 'Teto atingido';
}

/**
 * Só pelo ciclo, sem a fatura: o cartão cuja fatura de uma compra na data vence mais tarde.
 * Serve para já deixar um cartão escolhido quando só os cadastros estão à mão.
 */
export function longestToPay(cards: CardResponse[], date: string): CardResponse | undefined {
  const dueDate = (card: CardResponse) => dueDateOf(statementMonthFor(date, card), card);
  return cards.reduce<CardResponse | undefined>(
    (best, card) => (!best || dueDate(card) > dueDate(best) ? card : best),
    undefined,
  );
}

function roomOf(card: CardToday): number {
  const budget = card.budgetRemaining ?? Number.POSITIVE_INFINITY;
  return Math.max(0, Math.min(card.availableLimit, budget));
}
