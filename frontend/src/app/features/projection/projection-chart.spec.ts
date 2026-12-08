import { Month } from '../../core/api/generated/models';
import { chartOf } from './projection-chart';

function month(statementMonth: string, total: number, cardsTotal: number, budget?: number): Month {
  return {
    statementMonth,
    total,
    cardsTotal,
    otherFixedExpenses: total - cardsTotal,
    cards: [],
    budget:
      budget === undefined
        ? null
        : {
            budget,
            remaining: budget - cardsTotal,
            usagePercent: (cardsTotal / budget) * 100,
            overBudget: cardsTotal > budget,
          },
  };
}

const label = (statementMonth: string) => statementMonth.slice(5);

describe('chartOf', () => {
  it('should need at least two months to draw a line', () => {
    expect(chartOf([], (m) => m.total, label)).toBeNull();
    expect(chartOf([month('2026-12', 100, 50)], (m) => m.total, label)).toBeNull();
  });

  it('should scale from zero to the highest total, whatever the budget', () => {
    const chart = chartOf([month('2026-12', 1000, 400, 5000), month('2027-01', 500, 250, 5000)], (m) => m.total, label)!;

    // Maior total (1000) no topo, com a folga de 8; 400 de 1000 fica a 40% da altura útil.
    expect(chart.total.startsWith('M0 8 ')).toBe(true);
    expect(chart.cards.startsWith('M0 99.2 ')).toBe(true);
    expect(chart.total.endsWith(' 320 84')).toBe(true);
  });

  it('should mark the months where the cards go over the budget', () => {
    const chart = chartOf(
      [month('2026-12', 900, 600, 500), month('2027-01', 700, 400, 500), month('2027-02', 800, 550, 500)],
      (m) => m.total,
      label,
    )!;

    expect(chart.overBudget.map((dot) => dot.left)).toEqual([0, 100]);
  });

  it('should pick the heaviest month by the total it receives, the first one on a tie', () => {
    const months = [month('2026-12', 300, 100), month('2027-01', 900, 100), month('2027-02', 900, 100)];
    // O total pode incluir o que guardar, que não vem na projeção: a página passa a própria conta.
    const chart = chartOf(months, (m) => (m.statementMonth === '2026-12' ? 1200 : m.total), label)!;

    expect(chart.heaviest.statementMonth).toBe('2026-12');
    expect(chartOf(months, (m) => m.total, label)!.heaviest.statementMonth).toBe('2027-01');
  });

  it('should label every month and mark nothing without a budget', () => {
    const chart = chartOf([month('2026-12', 100, 50), month('2027-01', 100, 50)], (m) => m.total, label)!;

    expect(chart.overBudget).toEqual([]);
    expect(chart.ticks).toEqual([
      { left: 0, label: '12' },
      { left: 100, label: '01' },
    ]);
  });
});
