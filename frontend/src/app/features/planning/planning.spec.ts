import {
  describeGoal,
  describeIncome,
  monthHealth,
  toSave,
  travelBeyondGoal,
  travelGoalsIn,
} from './planning';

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

describe('division of the savings goal', () => {
  const goals = [
    { name: 'Chile', monthlyAmount: 400, lastMonth: '2027-03', shared: false },
    { name: 'Japão', monthlyAmount: 300, lastMonth: '2026-12', shared: false },
  ];

  it('should add travel and general savings without floating point errors', () => {
    expect(toSave({ travelSavings: 0.1, generalSavings: 0.2 })).toBe(0.3);
    expect(toSave({ travelSavings: 0, generalSavings: 0 })).toBe(0);
  });

  it('should keep only the goals that still ask for money in the month', () => {
    expect(travelGoalsIn(goals, '2026-12').map((goal) => goal.name)).toEqual(['Chile', 'Japão']);
    expect(travelGoalsIn(goals, '2027-01').map((goal) => goal.name)).toEqual(['Chile']);
    expect(travelGoalsIn(goals, '2027-04')).toEqual([]);
  });

  it('should tell how much the trips ask beyond the goal', () => {
    expect(travelBeyondGoal({ savingsTarget: 500, travelSavings: 700 })).toBe(200);
    expect(travelBeyondGoal({ savingsTarget: 500, travelSavings: 400 })).toBe(0);
    // Sem meta de guardar não há "além da meta": as viagens já saem do livre.
    expect(travelBeyondGoal({ savingsTarget: 0, travelSavings: 400 })).toBe(0);
  });
});
