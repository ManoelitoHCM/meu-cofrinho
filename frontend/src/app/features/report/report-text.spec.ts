import { MonthlyReportResponse } from '../../core/api/generated/models';
import { comparison, money, monthOf, reportText } from './report-text';

function report(overrides: Partial<MonthlyReportResponse> = {}): MonthlyReportResponse {
  return {
    month: '2026-11',
    total: 1600,
    previousTotal: 1200,
    cardsTotal: 600,
    otherFixedExpenses: 1000,
    cards: [{ cardId: 'a', cardName: 'Nubank', total: 600, budget: 400, overBudget: true }],
    categories: [
      { categoryId: null, categoryName: 'Sem categoria', total: 1300, previousTotal: 1000 },
      { categoryId: 'm', categoryName: 'Mercado', total: 300, previousTotal: 200 },
      { categoryId: 'l', categoryName: 'Lazer', total: 0, previousTotal: 80 },
    ],
    saved: 150,
    nextMonth: { month: '2026-12', total: 1200 },
    ...overrides,
  };
}

describe('report texts', () => {
  it('should format money with a plain space', () => {
    expect(money(1234.5)).toBe('R$ 1.234,50');
  });

  it('should name the month', () => {
    expect(monthOf('2026-11')).toBe('novembro');
    expect(monthOf('2027-01')).toBe('janeiro');
  });

  it('should compare with the previous month', () => {
    expect(comparison(1600, 1200, '2026-11')).toBe('R$ 400,00 a mais que outubro');
    expect(comparison(1000, 1200.5, '2027-01')).toBe('R$ 200,50 a menos que dezembro');
    expect(comparison(0.1 + 0.2, 0.3, '2026-11')).toBe('o mesmo que outubro');
  });
});

describe('reportText', () => {
  it('should summarize the month with totals only', () => {
    expect(reportText(report())).toBe(
      [
        '*Cabe no Cartão · fechamento de novembro*',
        '',
        'Gastos do mês: *R$ 1.600,00* (R$ 400,00 a mais que outubro)',
        '',
        'Cartões:',
        '• Nubank: R$ 600,00 de R$ 400,00 (passou do teto)',
        'Contas fora do cartão: R$ 1.000,00',
        '',
        'Maiores categorias:',
        '• Sem categoria: R$ 1.300,00',
        '• Mercado: R$ 300,00',
        '',
        'Guardado nas metas: R$ 150,00',
        'Dezembro já tem R$ 1.200,00 comprometidos.',
        '',
        'Saiba se cabe antes de passar o cartão: https://meu-cofrinho-app.web.app',
      ].join('\n'),
    );
  });

  it('should skip what is empty', () => {
    const text = reportText(
      report({
        cards: [{ cardId: 'a', cardName: 'Inter', total: 50, budget: null, overBudget: false }],
        otherFixedExpenses: 0,
        categories: [],
        saved: 0,
      }),
    );

    expect(text).toContain('• Inter: R$ 50,00\n');
    expect(text).not.toContain('Contas fora do cartão');
    expect(text).not.toContain('Maiores categorias');
    expect(text).not.toContain('Guardado');
  });
});
