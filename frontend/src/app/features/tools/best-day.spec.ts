import { bestDayOf, rankByDaysToPay } from './best-day';

// Vence dia 15 e fecha 7 dias antes: em dezembro de 2026 fecha 08/12 e vence 15/12
const nubank = { name: 'Nubank', dueDay: 15, closingDaysBeforeDue: 7 };
// Vence dia 5 e fecha 7 dias antes: o fechamento de dezembro é 29/12 (7 dias antes de 05/01)
const inter = { name: 'Inter', dueDay: 5, closingDaysBeforeDue: 7 };

describe('bestDayOf', () => {
  it('should send a purchase made on the closing day to the next bill, with the longest term', () => {
    expect(bestDayOf('2026-12-08', nubank)).toEqual({
      name: 'Nubank',
      dueDate: '2027-01-15',
      daysToPay: 38,
      bestDay: '2026-12-08',
    });
  });

  it('should count the term until the due date of the current bill before the closing day', () => {
    expect(bestDayOf('2026-12-08', inter)).toEqual({
      name: 'Inter',
      dueDate: '2027-01-05',
      daysToPay: 28,
      bestDay: '2026-12-29',
    });
  });

  it("should point to next month's closing day once this month's has passed", () => {
    const result = bestDayOf('2026-12-10', nubank);

    expect(result.bestDay).toBe('2027-01-08');
    expect(result.dueDate).toBe('2027-01-15');
    expect(result.daysToPay).toBe(36);
  });
});

describe('rankByDaysToPay', () => {
  it('should put the card with the longest term first', () => {
    const ranking = rankByDaysToPay('2026-12-08', [inter, nubank]);

    expect(ranking.map((card) => card.name)).toEqual(['Nubank', 'Inter']);
  });

  it('should keep the typed order when two cards give the same term', () => {
    const other = { ...nubank, name: 'Outro' };

    expect(rankByDaysToPay('2026-12-08', [nubank, other]).map((card) => card.name)).toEqual([
      'Nubank',
      'Outro',
    ]);
  });
});
