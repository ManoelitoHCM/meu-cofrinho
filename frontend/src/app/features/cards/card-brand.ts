import { CardRequest } from '../../core/api/generated/models';

export type CardBrand = CardRequest['brand'];

/** Nome de exibição de cada bandeira. A ordem aqui é a ordem do select. */
export const CARD_BRANDS: Record<CardBrand, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  ELO: 'Elo',
  AMERICAN_EXPRESS: 'American Express',
  HIPERCARD: 'Hipercard',
  OTHER: 'Outra',
};
