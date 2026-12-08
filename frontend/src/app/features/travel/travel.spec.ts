import {
  describeProgress,
  monthlyTotal,
  monthsLabel,
  partLabel,
  planFit,
  planFitMessage,
  previewMonthly,
  progressOf,
  savedByOthers,
  shareLabel,
  splitInHalf,
} from './travel';

describe('previewMonthly', () => {
  // Os mesmos casos do TravelGoalCalculatorTest: as duas pontas seguem a mesma regra (D-165).
  const today = '2026-12-07';

  it('should split the target by the months before the trip, rounding up', () => {
    expect(previewMonthly(12000, '2027-07-15', today)).toEqual({ monthsLeft: 7, monthly: 1714.29 });
    expect(previewMonthly(100, '2027-03-01', today)).toEqual({ monthsLeft: 3, monthly: 33.34 });
  });

  it('should ask for everything now when the trip is this month', () => {
    expect(previewMonthly(3000, '2026-12-20', today)).toEqual({ monthsLeft: 0, monthly: 3000 });
    expect(previewMonthly(3000, today, today)).toEqual({ monthsLeft: 0, monthly: 3000 });
  });

  it('should count one month when the trip is next month', () => {
    expect(previewMonthly(12000, '2027-01-02', today)).toEqual({ monthsLeft: 1, monthly: 12000 });
  });

  it('should not preview without target, without date or with a past date', () => {
    expect(previewMonthly(null, '2027-07-15', today)).toBeNull();
    expect(previewMonthly(0, '2027-07-15', today)).toBeNull();
    expect(previewMonthly(12000, '', today)).toBeNull();
    expect(previewMonthly(12000, '2026-12-06', today)).toBeNull();
  });
});

describe('progressOf', () => {
  it('should be the saved fraction, never above 1', () => {
    expect(progressOf({ saved: 3000, targetAmount: 12000 })).toBe(0.25);
    expect(progressOf({ saved: 13000, targetAmount: 12000 })).toBe(1);
  });
});

describe('describeProgress', () => {
  const goal = {
    status: 'ACTIVE' as const,
    myMonthlyAmount: 1428.58,
    monthsLeft: 7,
    shared: false,
  };

  it('should describe each status', () => {
    expect(describeProgress(goal)).toBe('R$ 1.428,58 por mês, por 7 meses');
    expect(describeProgress({ ...goal, myMonthlyAmount: 500, monthsLeft: 1 })).toBe(
      'R$ 500,00 por mês, por 1 mês',
    );
    expect(describeProgress({ ...goal, myMonthlyAmount: 3000, monthsLeft: 0 })).toBe(
      'Viagem neste mês: falta guardar R$ 3.000,00',
    );
    expect(describeProgress({ ...goal, status: 'REACHED', myMonthlyAmount: 0 })).toBe(
      'Meta atingida',
    );
    expect(describeProgress({ ...goal, status: 'EXPIRED', myMonthlyAmount: 0 })).toBe(
      'A data da viagem passou',
    );
  });

  it('should tell that a shared goal shows only my part', () => {
    expect(describeProgress({ ...goal, myMonthlyAmount: 714.29, shared: true })).toBe(
      'R$ 714,29 por mês (sua parte), por 7 meses',
    );
  });
});

describe('shareLabel', () => {
  it('should say who the goal is shared with', () => {
    expect(shareLabel({ shared: true, mine: true, partnerName: 'Ana' })).toBe('Dividida com Ana');
    expect(shareLabel({ shared: true, mine: false, partnerName: 'Ana' })).toBe(
      'Meta de Ana, dividida com você',
    );
    expect(shareLabel({ shared: false, mine: true, partnerName: null })).toBeNull();
  });
});

describe('savedByOthers', () => {
  it('should subtract what I saved, in cents', () => {
    expect(savedByOthers({ saved: 0.3, savedByMe: 0.1 })).toBe(0.2);
    expect(savedByOthers({ saved: 500, savedByMe: 500 })).toBe(0);
  });
});

describe('monthsLabel', () => {
  it('should use singular and plural', () => {
    expect(monthsLabel(1)).toBe('1 mês');
    expect(monthsLabel(7)).toBe('7 meses');
  });
});

describe('monthlyTotal', () => {
  it('should add only active goals, in cents', () => {
    expect(
      monthlyTotal([
        { status: 'ACTIVE', myMonthlyAmount: 0.1 },
        { status: 'ACTIVE', myMonthlyAmount: 0.2 },
        { status: 'REACHED', myMonthlyAmount: 0 },
        { status: 'EXPIRED', myMonthlyAmount: 999 },
      ]),
    ).toBe(0.3);
  });
});

describe('planFit', () => {
  const month = { income: 5000, leftover: 3500, savingsTarget: 500 };

  it('should fit in the savings goal', () => {
    expect(planFit(400, month)).toBe('fits');
    expect(planFit(500, month)).toBe('fits');
    expect(planFitMessage(400, month)).toBe(
      'Cabe no que você planeja guardar por mês (R$ 500,00). Sobram R$ 100,00 para a poupança.',
    );
  });

  it('should warn when it fits in the leftover but passes the savings goal', () => {
    expect(planFit(800, month)).toBe('over-goal');
    expect(planFitMessage(800, month)).toBe(
      'Cabe na sobra do mês, mas passa do que você planeja guardar (R$ 500,00). A diferença sai do livre para gastar.',
    );
  });

  it('should compare with the leftover when there is no savings goal', () => {
    const withoutGoal = { ...month, savingsTarget: 0 };
    expect(planFit(800, withoutGoal)).toBe('fits');
    expect(planFitMessage(800, withoutGoal)).toBe('Cabe na sobra do mês (R$ 3.500,00, renda menos gastos).');
  });

  it('should say how much is missing when it passes the leftover', () => {
    expect(planFit(4000, month)).toBe('over-leftover');
    expect(planFitMessage(4000, month)).toBe(
      'Faltam R$ 500,00 no mês para as parcelas caberem na sobra (renda menos gastos).',
    );
    // Sobra negativa: falta a parcela inteira mais o que os gastos já passam da renda.
    expect(planFitMessage(300, { income: 5000, leftover: -200, savingsTarget: 0 })).toContain('Faltam R$ 500,00');
  });

  it('should ask for the income when there is none', () => {
    expect(planFit(800, { income: 0, leftover: -1500, savingsTarget: 0 })).toBe('no-income');
    expect(planFit(800, undefined)).toBe('no-income');
    expect(planFitMessage(800, undefined)).toContain('Cadastre sua renda');
  });
});

describe('partLabel', () => {
  it('should say half or the income share (D-204)', () => {
    expect(partLabel({ mySharePercent: 50, partnerName: 'Ana' })).toBe('Metade da parcela; Ana guarda a outra');
    expect(partLabel({ mySharePercent: null, partnerName: 'Ana' })).toBe('Metade da parcela; Ana guarda a outra');
    expect(partLabel({ mySharePercent: 60, partnerName: 'Ana' })).toBe('60% da parcela, pela renda; Ana guarda o resto');
  });
});

describe('splitInHalf', () => {
  it('should round each half up, like the API', () => {
    expect(splitInHalf(600)).toBe(300);
    expect(splitInHalf(1714.29)).toBe(857.15);
    expect(splitInHalf(0.01)).toBe(0.01);
  });
});
