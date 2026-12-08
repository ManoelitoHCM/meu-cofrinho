import { checkPurchase } from '../purchase-check/purchase-check';
import { SimulatorFormValue, hasChecks, toSimulatorInput } from './installment-simulator';

// Vence dia 10 e fecha 7 dias antes: em 08/12/2026 a fatura de dezembro já fechou (03/12)
const TODAY = '2026-12-08';

const base: SimulatorFormValue = {
  total: '1.200,00',
  installmentCount: 3,
  dueDay: 10,
  closingDaysBeforeDue: 7,
  availableLimit: '',
  monthlyBudget: '',
  committed: '',
  leftover: '',
};

describe('toSimulatorInput', () => {
  it('should not simulate without a value or with a cycle out of range', () => {
    expect(toSimulatorInput({ ...base, total: '' }, TODAY)).toBeNull();
    expect(toSimulatorInput({ ...base, dueDay: 32 }, TODAY)).toBeNull();
    expect(toSimulatorInput({ ...base, closingDaysBeforeDue: 0 }, TODAY)).toBeNull();
    expect(toSimulatorInput({ ...base, dueDay: null }, TODAY)).toBeNull();
  });

  it('should only split the installments when nothing else is typed', () => {
    const input = toSimulatorInput(base, TODAY)!;

    expect(input.card).toEqual({ dueDay: 10, closingDaysBeforeDue: 7, monthlyBudget: null });
    expect(input.availableLimit).toBe(1200);
    expect(input.cardMonths.size).toBe(0);
    expect(input.plannedMonths).toBeNull();
    expect(checkPurchase(input).reasons).toEqual([]);
  });

  it('should repeat what is already on the bill and what is left in every installment month', () => {
    const input = toSimulatorInput(
      { ...base, monthlyBudget: '1.500,00', committed: '500,00', leftover: '800,00' },
      TODAY,
    )!;

    expect([...input.cardMonths.keys()]).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(input.cardMonths.get('2027-01')).toEqual({ total: 500, budget: 1500 });
    expect(input.plannedMonths?.get('2027-03')).toEqual({ leftover: 800, freeToSpend: 800 });
  });

  it('should read the number inputs typed as text', () => {
    const input = toSimulatorInput(
      {
        ...base,
        dueDay: '10',
        closingDaysBeforeDue: '7',
        installmentCount: '3' as unknown as number,
      },
      TODAY,
    );

    expect(input?.installmentCount).toBe(3);
    expect(input?.card.dueDay).toBe(10);
  });

  it('should give the same answer as the app for the limit, the cap and what is left', () => {
    const check = checkPurchase(
      toSimulatorInput(
        {
          ...base,
          availableLimit: '1.000,00',
          monthlyBudget: '1.500,00',
          committed: '1.200,00',
          leftover: '300,00',
        },
        TODAY,
      )!,
    );

    expect(check.verdict).toBe('doesNotFit');
    expect(check.reasons).toEqual([
      'Falta R$ 200,00 de limite no cartão.',
      'Em 3 meses, os gastos passam da renda.',
      'Em 3 meses, a fatura passa do teto do cartão.',
    ]);
  });
});

describe('hasChecks', () => {
  it('should only say whether it fits when there is something to compare with', () => {
    expect(hasChecks(base)).toBe(false);
    expect(hasChecks({ ...base, monthlyBudget: '1.500,00' })).toBe(true);
    expect(hasChecks({ ...base, leftover: '0,00' })).toBe(true);
  });
});
