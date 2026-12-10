import { SettlementResponse } from '../../core/api/generated/models';
import { money, monthOf } from '../report/report-text';

/**
 * Textos do acerto do casal (D-203, D-204). O saldo vem pronto da API: positivo, o parceiro deve a
 * quem está vendo; negativo, quem está vendo deve ao parceiro.
 */

type Settlement = Pick<
  SettlementResponse,
  | 'month'
  | 'partnerName'
  | 'myPaid'
  | 'partnerPaid'
  | 'byIncome'
  | 'mySharePercent'
  | 'myPart'
  | 'partnerPart'
  | 'balance'
>;

const percentFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** 60 → "60%"; 33.33 → "33,33%". */
export function percent(value: number): string {
  return `${percentFormat.format(value)}%`;
}

/** A parte do parceiro, em centavos para não sofrer com o ponto flutuante: 100 − 33,33 = 66,67. */
export function partnerPercent(mySharePercent: number): number {
  return (10000 - Math.round(mySharePercent * 100)) / 100;
}

/** "Bruno te deve R$ 100,00", "Você deve R$ 100,00 para Bruno" ou "Vocês estão quites". */
export function balanceHeadline(settlement: Pick<Settlement, 'balance' | 'partnerName'>): string {
  const balance = settlement.balance ?? 0;
  if (balance > 0) {
    return `${settlement.partnerName} te deve ${money(balance)}`;
  }
  if (balance < 0) {
    return `Você deve ${money(-balance)} para ${settlement.partnerName}`;
  }
  return 'Vocês estão quites';
}

/** "Meio a meio" ou "Pela renda: você 60%, Bruno 40%". */
export function splitLabel(
  settlement: Pick<Settlement, 'byIncome' | 'mySharePercent' | 'partnerName'>,
): string {
  const mine = settlement.mySharePercent;
  if (!settlement.byIncome || mine == null) {
    return 'Meio a meio';
  }
  return `Pela renda: você ${percent(mine)}, ${settlement.partnerName} ${percent(partnerPercent(mine))}`;
}

/**
 * A mensagem para mandar ao parceiro pelo WhatsApp, escrita por quem manda. Só totais: nem as
 * categorias nem as compras saem do app.
 */
export function settlementText(settlement: Settlement): string {
  const myPart = money(settlement.myPart ?? 0);
  const partnerPart = money(settlement.partnerPart ?? 0);
  const mine = settlement.mySharePercent;
  const split =
    settlement.byIncome && mine != null
      ? `Dividindo pela renda (${percent(mine)} eu, ${percent(partnerPercent(mine))} você), a minha parte é ${myPart} e a sua, ${partnerPart}.`
      : `Dividindo meio a meio, a minha parte é ${myPart} e a sua, ${partnerPart}.`;
  const balance = settlement.balance ?? 0;
  let result = '*Estamos quites.*';
  if (balance > 0) {
    result = `*Você me deve ${money(balance)}.*`;
  } else if (balance < 0) {
    result = `*Eu te devo ${money(-balance)}.*`;
  }
  return [
    `*Cabe no Cartão · acerto de ${monthOf(settlement.month)}*`,
    '',
    `Nas categorias do casal, eu paguei ${money(settlement.myPaid)} e você, ${money(settlement.partnerPaid ?? 0)}.`,
    split,
    result,
  ].join('\n');
}
