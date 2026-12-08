import { addMonths } from '../../core/ui/dates';
import { parseMoney } from '../../core/ui/money';
import { statementMonthFor } from '../cards/billing-cycle';
import { CardMonth, PlannedMonth, PurchaseCheckInput } from '../purchase-check/purchase-check';
import { MAX_INSTALLMENTS } from '../purchases/installments';

/**
 * Simulador público de compra parcelada (D-213): o "Cabe no cartão?" do app (D-199) sem conta.
 * No app, cada mês vem das faturas e do planejamento da pessoa; aqui, do que ela digita, repetido
 * em todos os meses das parcelas.
 */
export interface SimulatorFormValue {
  /** Valores com máscara de moeda ("1.200,00"). */
  total: string | null;
  installmentCount: number;
  /** O ion-input type="number" pode devolver texto. */
  dueDay: number | string | null;
  closingDaysBeforeDue: number | string | null;
  /** Opcionais: sem eles, o simulador só divide as parcelas. */
  availableLimit: string | null;
  monthlyBudget: string | null;
  /** O que já vem na fatura todo mês (parcelas, assinaturas). */
  committed: string | null;
  /** Quanto sobra da renda por mês, depois das contas. */
  leftover: string | null;
}

/** Algo a comparar além das parcelas? Sem isso, o resultado não diz se cabe. */
export function hasChecks(value: SimulatorFormValue): boolean {
  return [value.availableLimit, value.monthlyBudget, value.committed, value.leftover].some(
    (field) => parseMoney(field) !== null,
  );
}

/** Formulário → entrada do checkPurchase; null enquanto falta o valor ou o ciclo é inválido. */
export function toSimulatorInput(
  value: SimulatorFormValue,
  today: string,
): PurchaseCheckInput | null {
  const total = parseMoney(value.total);
  const installmentCount = Number(value.installmentCount);
  const dueDay = Number(value.dueDay);
  const closingDaysBeforeDue = Number(value.closingDaysBeforeDue);
  if (
    total === null ||
    total <= 0 ||
    !isWhole(installmentCount, 1, MAX_INSTALLMENTS) ||
    !isWhole(dueDay, 1, 31) ||
    !isWhole(closingDaysBeforeDue, 1, 15)
  ) {
    return null;
  }

  const card = { dueDay, closingDaysBeforeDue, monthlyBudget: parseMoney(value.monthlyBudget) };
  const first = statementMonthFor(today, card);
  const months = Array.from({ length: installmentCount }, (_, i) => addMonths(first, i));
  const committed = parseMoney(value.committed);
  const leftover = parseMoney(value.leftover);

  return {
    total,
    installmentCount,
    purchaseDate: today,
    card,
    // Sem o limite, não há o que conferir: a compra cabe nele
    availableLimit: parseMoney(value.availableLimit) ?? total,
    // Sem o que já vem na fatura, o checkPurchase usa só o teto do cartão
    cardMonths: new Map(
      committed === null
        ? []
        : months.map((month): [string, CardMonth] => [
            month,
            { total: committed, budget: card.monthlyBudget },
          ]),
    ),
    // Sem planejamento separado aqui, a sobra é também o livre para gastar
    plannedMonths:
      leftover === null
        ? null
        : new Map(
            months.map((month): [string, PlannedMonth] => [
              month,
              { leftover, freeToSpend: leftover },
            ]),
          ),
  };
}

function isWhole(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}
