import {
  balanceAtStart,
  describeGoal,
  describeIncome,
  firstNegativeMonth,
  monthHealth,
  savingLines,
  savingsByMonth,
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

describe('balanceAtStart', () => {
  it('should take what is free out of the balance at the end of the month', () => {
    expect(balanceAtStart({ estimatedBalance: 2500.3, freeToSpend: 1500.1 })).toBe(1000.2);
    expect(balanceAtStart({ estimatedBalance: 0, freeToSpend: 500 })).toBe(-500);
  });

  it('should be null when the person did not inform the balance', () => {
    expect(balanceAtStart({ estimatedBalance: null, freeToSpend: 500 })).toBeNull();
  });
});

describe('firstNegativeMonth', () => {
  it('should find the first month that ends below zero', () => {
    const months = [
      { month: '2026-12', estimatedBalance: 0 },
      { month: '2027-01', estimatedBalance: -10 },
      { month: '2027-02', estimatedBalance: -20 },
    ];
    expect(firstNegativeMonth(months)).toBe('2027-01');
    expect(firstNegativeMonth(months.slice(0, 1))).toBeNull();
    expect(firstNegativeMonth([{ month: '2026-12', estimatedBalance: null }])).toBeNull();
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

describe('savings shown in the projection', () => {
  const month = (value: string, travelSavings: number, generalSavings: number) => ({
    month: value,
    income: 5000,
    committed: 3000,
    savingsTarget: 1000,
    travelSavings,
    generalSavings,
    leftover: 2000,
    freeToSpend: 1000,
  });
  const planning = {
    travelGoals: [
      { name: 'Chile', monthlyAmount: 400, lastMonth: '2027-01', shared: false },
      { name: 'Japão', monthlyAmount: 150, lastMonth: '2027-06', shared: true },
    ],
    months: [month('2026-12', 550, 450), month('2027-02', 150, 850)],
  };

  it('should map each month to how much to save', () => {
    expect(savingsByMonth(planning.months)).toEqual(
      new Map([
        ['2026-12', 1000],
        ['2027-02', 1000],
      ]),
    );
  });

  it('should list each trip, with the share of a shared goal, and the savings', () => {
    expect(savingLines(planning, '2026-12')).toEqual([
      { label: 'Chile', detail: 'Meta de viagem', amount: 400 },
      { label: 'Japão', detail: 'Meta de viagem · sua parte', amount: 150 },
      { label: 'Poupança', detail: 'O resto da meta de guardar', amount: 450 },
    ]);
    // O Chile para no mês antes da viagem.
    expect(savingLines(planning, '2027-02').map((line) => line.label)).toEqual([
      'Japão',
      'Poupança',
    ]);
  });

  it('should show nothing for a month outside the planning', () => {
    expect(savingLines(planning, '2026-11')).toEqual([]);
    expect(savingLines(planning, '2028-01')).toEqual([]);
  });

  it('should leave out the savings line when the trips take the whole goal', () => {
    const noSavings = { ...planning, months: [month('2026-12', 550, 0)] };
    expect(savingLines(noSavings, '2026-12').map((line) => line.label)).toEqual(['Chile', 'Japão']);
  });
});
