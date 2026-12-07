import { describeGoal, describeIncome, monthHealth } from './planning';

describe('describeIncome', () => {
  it('should describe monthly and yearly incomes', () => {
    expect(describeIncome({ frequency: 'MONTHLY', paymentMonth: null })).toBe('Todo mês');
    expect(describeIncome({ frequency: 'YEARLY', paymentMonth: 12 })).toBe('Todo ano em dezembro');
  });
});

describe('describeGoal', () => {
  it('should describe a percent goal with a decimal comma', () => {
    expect(describeGoal({ mode: 'PERCENT', value: 10 })).toBe('10% da renda');
    expect(describeGoal({ mode: 'PERCENT', value: 12.5 })).toBe('12,5% da renda');
  });

  it('should describe a fixed amount goal', () => {
    expect(describeGoal({ mode: 'AMOUNT', value: 1500 })).toBe('R$ 1.500,00 por mês');
  });
});

describe('monthHealth', () => {
  it('should be ok when there is money left after saving', () => {
    expect(monthHealth({ leftover: 1000, freeToSpend: 500 })).toBe('ok');
    expect(monthHealth({ leftover: 500, freeToSpend: 0 })).toBe('ok');
  });

  it('should be short when there is money left but not enough to save the goal', () => {
    expect(monthHealth({ leftover: 300, freeToSpend: -200 })).toBe('short');
  });

  it('should be negative when the expenses are above the income', () => {
    expect(monthHealth({ leftover: -1, freeToSpend: -501 })).toBe('negative');
  });
});
