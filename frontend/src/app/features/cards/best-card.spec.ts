import { CardResponse } from '../../core/api/generated/models';
import { CardToday, longestToPay, noRoomReason, rankCards } from './best-card';

const TODAY = '2026-12-07';

function card(overrides: Partial<CardToday>): CardToday {
  return {
    cardId: 'a',
    cardName: 'Nubank',
    dueDate: '2027-01-10',
    budgetRemaining: 1000,
    availableLimit: 3000,
    ...overrides,
  };
}

describe('rankCards', () => {
  it('should put first the card that gives more days to pay', () => {
    const ranking = rankCards(
      [
        card({ cardId: 'closes-soon', cardName: 'Itaú', dueDate: '2026-12-15' }),
        card({ cardId: 'just-closed', cardName: 'Nubank', dueDate: '2027-01-10' }),
      ],
      TODAY,
    );

    expect(ranking.map((c) => c.cardId)).toEqual(['just-closed', 'closes-soon']);
    expect(ranking.map((c) => c.daysToPay)).toEqual([34, 8]);
  });

  it('should send to the end a card without room, even with more days to pay', () => {
    const ranking = rankCards(
      [
        card({ cardId: 'full', dueDate: '2027-01-15', budgetRemaining: -50 }),
        card({ cardId: 'no-limit', dueDate: '2027-01-14', availableLimit: 0 }),
        card({ cardId: 'ok', dueDate: '2026-12-15' }),
      ],
      TODAY,
    );

    expect(ranking.map((c) => c.cardId)).toEqual(['ok', 'full', 'no-limit']);
    expect(ranking[1].room).toBe(0);
  });

  it('should break a tie on days by the room left', () => {
    const ranking = rankCards(
      [
        card({ cardId: 'small', budgetRemaining: 200 }),
        card({ cardId: 'big', budgetRemaining: 900 }),
      ],
      TODAY,
    );

    expect(ranking.map((c) => c.cardId)).toEqual(['big', 'small']);
  });

  it('should use the available limit as room when the card has no budget', () => {
    const [ranked] = rankCards([card({ budgetRemaining: null, availableLimit: 2500 })], TODAY);

    expect(ranked.room).toBe(2500);
  });

  it('should cap the room by the limit when the budget is larger', () => {
    const [ranked] = rankCards([card({ budgetRemaining: 1500, availableLimit: 400 })], TODAY);

    expect(ranked.room).toBe(400);
  });
});

describe('noRoomReason', () => {
  it('should tell the limit apart from the budget', () => {
    expect(noRoomReason(card({ availableLimit: 0 }))).toBe('Sem limite');
    expect(noRoomReason(card({ budgetRemaining: 0 }))).toBe('Teto atingido');
  });
});

describe('longestToPay', () => {
  it('should pick the card whose invoice for the date is due last', () => {
    const cards = [
      { id: 'itau', dueDay: 15, closingDaysBeforeDue: 7 },
      { id: 'nubank', dueDay: 10, closingDaysBeforeDue: 7 },
    ] as CardResponse[];

    // Em 7/12: o Itaú fecha 8/12 (vence 15/12); o Nubank fechou 3/12 (vence 10/01).
    expect(longestToPay(cards, TODAY)?.id).toBe('nubank');
    expect(longestToPay([], TODAY)).toBeUndefined();
  });
});
