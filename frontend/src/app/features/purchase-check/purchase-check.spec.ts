import { CardMonth, PlannedMonth, PurchaseCheckInput, checkPurchase } from './purchase-check';

describe('checkPurchase', () => {
  // Vence dia 10 e fecha 7 dias antes: compra em 01/12 cai na fatura de dezembro.
  const card = { dueDay: 10, closingDaysBeforeDue: 7, monthlyBudget: 1500 };
  const planned = (leftover: number, freeToSpend: number): PlannedMonth => ({
    leftover,
    freeToSpend,
  });

  function input(overrides: Partial<PurchaseCheckInput> = {}): PurchaseCheckInput {
    return {
      total: 1200,
      installmentCount: 3,
      purchaseDate: '2026-12-01',
      card,
      availableLimit: 5000,
      cardMonths: new Map<string, CardMonth>([
        ['2026-12', { total: 500, budget: 1500 }],
        ['2027-01', { total: 200, budget: 1500 }],
      ]),
      plannedMonths: new Map([
        ['2026-12', planned(2000, 1000)],
        ['2027-01', planned(2000, 1000)],
        ['2027-02', planned(2000, 1000)],
      ]),
      ...overrides,
    };
  }

  it('should fit when every installment fits the budget and the planning', () => {
    const check = checkPurchase(input());

    expect(check.verdict).toBe('fits');
    expect(check.reasons).toEqual([]);
    expect(check.months).toEqual([
      {
        month: '2026-12',
        installment: 400,
        invoiceAfter: 900,
        budget: 1500,
        freeAfter: 600,
        status: 'ok',
      },
      {
        month: '2027-01',
        installment: 400,
        invoiceAfter: 600,
        budget: 1500,
        freeAfter: 600,
        status: 'ok',
      },
      // Mês sem nada lançado no cartão: o teto vem do cadastro do cartão.
      {
        month: '2027-02',
        installment: 400,
        invoiceAfter: 400,
        budget: 1500,
        freeAfter: 600,
        status: 'ok',
      },
    ]);
  });

  it('should be tight when an invoice goes over the card budget', () => {
    const check = checkPurchase(
      input({ cardMonths: new Map([['2026-12', { total: 1300, budget: 1500 }]]) }),
    );

    expect(check.verdict).toBe('tight');
    expect(check.months[0].status).toBe('overBudget');
    expect(check.reasons).toEqual(['Em 1 mês, a fatura passa do teto do cartão.']);
  });

  it('should be tight when the installment takes money planned to be saved', () => {
    const months = new Map([
      ['2026-12', planned(900, 300)],
      ['2027-01', planned(900, 300)],
      ['2027-02', planned(2000, 1000)],
    ]);
    const check = checkPurchase(input({ plannedMonths: months }));

    expect(check.verdict).toBe('tight');
    expect(check.months.map((m) => m.status)).toEqual(['eatsSavings', 'eatsSavings', 'ok']);
    expect(check.months[0].freeAfter).toBe(-100);
    expect(check.reasons).toEqual(['Em 2 meses, tira dinheiro do que você planeja guardar.']);
  });

  it('should not fit when the expenses go over the income', () => {
    const months = new Map([['2026-12', planned(300, 0)]]);
    const check = checkPurchase(input({ plannedMonths: months }));

    expect(check.verdict).toBe('doesNotFit');
    expect(check.months[0].status).toBe('short');
    expect(check.reasons).toEqual(['Em 1 mês, os gastos passam da renda.']);
  });

  it('should not fit when the card has no limit for the whole purchase', () => {
    const check = checkPurchase(input({ availableLimit: 1000 }));

    expect(check.verdict).toBe('doesNotFit');
    expect(check.fitsLimit).toBe(false);
    expect(check.missingLimit).toBe(200);
    expect(check.reasons).toEqual(['Falta R$ 200,00 de limite no cartão.']);
  });

  it('should only check the card when there is no income in the planning', () => {
    const check = checkPurchase(input({ plannedMonths: null }));

    expect(check.verdict).toBe('fits');
    expect(check.months.every((m) => m.freeAfter === null)).toBe(true);
    expect(check.reasons).toEqual([
      'Cadastre sua renda em Planejar para saber se cabe no orçamento.',
    ]);
  });

  it('should skip the budget when the card has none', () => {
    const noBudget = { dueDay: 10, closingDaysBeforeDue: 7, monthlyBudget: null };
    const check = checkPurchase(input({ card: noBudget, cardMonths: new Map() }));

    expect(check.months.every((m) => m.budget === null && m.status === 'ok')).toBe(true);
  });

  it('should add the installments in cents', () => {
    const check = checkPurchase(
      input({
        total: 0.3,
        installmentCount: 3,
        cardMonths: new Map([['2026-12', { total: 0.1, budget: null }]]),
      }),
    );

    expect(check.months[0].invoiceAfter).toBe(0.2);
  });
});
