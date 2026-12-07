import { IncomeEstimate } from '../../core/api/generated/models';
import { describeIncomeType, estimateParams, estimateView, typeFitsFrequency, validVacationDays } from './income-type';

const estimate = (values: Partial<IncomeEstimate>): IncomeEstimate => ({
  grossAmount: 0,
  inss: 0,
  incomeTax: 0,
  netAmount: 0,
  ...values,
});

describe('typeFitsFrequency', () => {
  it('should allow net always, gross salary only monthly and the rest only yearly', () => {
    expect(typeFitsFrequency('NET', 'MONTHLY')).toBe(true);
    expect(typeFitsFrequency('NET', 'YEARLY')).toBe(true);
    expect(typeFitsFrequency('GROSS_SALARY', 'MONTHLY')).toBe(true);
    expect(typeFitsFrequency('GROSS_SALARY', 'YEARLY')).toBe(false);
    expect(typeFitsFrequency('THIRTEENTH_FIRST', 'YEARLY')).toBe(true);
    expect(typeFitsFrequency('VACATION', 'MONTHLY')).toBe(false);
  });
});

describe('validVacationDays', () => {
  it('should follow the CLT limits', () => {
    expect(validVacationDays(30, 0)).toBe(true);
    expect(validVacationDays(20, 10)).toBe(true);
    expect(validVacationDays(20, null)).toBe(true);
    expect(validVacationDays(4, 0)).toBe(false);
    expect(validVacationDays(15, 11)).toBe(false);
    expect(validVacationDays(25, 10)).toBe(false);
    expect(validVacationDays(null, 0)).toBe(false);
  });
});

describe('estimateParams', () => {
  it('should skip net incomes, missing salaries and invalid vacation days', () => {
    expect(estimateParams('NET', 'MONTHLY', 5000, null, null)).toBeNull();
    expect(estimateParams('GROSS_SALARY', 'MONTHLY', null, null, null)).toBeNull();
    expect(estimateParams('VACATION', 'YEARLY', 5000, 25, 10)).toBeNull();
  });

  it('should send the vacation days only for vacations', () => {
    expect(estimateParams('THIRTEENTH_SINGLE', 'YEARLY', 5000, 30, 0)).toEqual({
      type: 'THIRTEENTH_SINGLE',
      salary: 5000,
    });
    expect(estimateParams('VACATION', 'YEARLY', 5000, 30, null)).toEqual({
      type: 'VACATION',
      salary: 5000,
      vacationDays: 30,
      soldVacationDays: 0,
    });
  });
});

describe('estimateView', () => {
  it('should show the taxes of a gross salary', () => {
    const view = estimateView(
      { type: 'GROSS_SALARY', salary: 6000 },
      estimate({ grossAmount: 6000, inss: 641.51, incomeTax: 385.1, netAmount: 4973.39 }),
    );
    expect(view.lines.map((line) => line.label)).toEqual(['INSS', 'Imposto de renda']);
    expect(view.total).toBe(4973.39);
  });

  it('should tell that the first thirteenth installment has no deductions', () => {
    const view = estimateView(
      { type: 'THIRTEENTH_FIRST', salary: 6000 },
      estimate({ grossAmount: 3000, netAmount: 3000 }),
    );
    expect(view.totalLabel).toBe('Entra na 1ª parcela');
    expect(view.note).toContain('2ª parcela');
  });

  it('should take the taxes of the whole thirteenth from the second installment', () => {
    const view = estimateView(
      { type: 'THIRTEENTH_SECOND', salary: 6000 },
      estimate({ grossAmount: 3000, inss: 641.51, incomeTax: 385.1, netAmount: 1973.39 }),
    );
    expect(view.lines.map((line) => line.label)).toEqual([
      'A outra metade do 13º',
      'INSS do 13º inteiro',
      'IR do 13º inteiro',
    ]);
    expect(view.total).toBe(1973.39);
  });

  it('should show the vacation bonus, the allowance and a smaller income tax', () => {
    const view = estimateView(
      { type: 'VACATION', salary: 6000, vacationDays: 20, soldVacationDays: 10 },
      estimate({
        grossAmount: 4000,
        inss: 186.67,
        incomeTax: -262.65,
        netAmount: 4075.98,
        vacationBonus: 1333.33,
        vacationAllowance: 2666.67,
      }),
    );
    expect(view.lines).toEqual([
      { label: 'Terço de 20 dias de férias', value: 1333.33, sign: '+' },
      { label: 'Abono de 10 dias vendidos', value: 2666.67, sign: '+' },
      { label: 'INSS a mais', value: 186.67, sign: '−' },
      { label: 'IR do mês fica menor', value: 262.65, sign: '+' },
    ]);
    expect(view.total).toBe(4075.98);
  });

  it('should leave the allowance out when no day is sold', () => {
    const view = estimateView(
      { type: 'VACATION', salary: 6000, vacationDays: 30, soldVacationDays: 0 },
      estimate({ inss: 280, incomeTax: 652.75, netAmount: 1067.25, vacationBonus: 2000, vacationAllowance: 0 }),
    );
    expect(view.lines.map((line) => line.label)).toEqual(['Terço de 30 dias de férias', 'INSS a mais', 'IR a mais']);
  });
});

describe('describeIncomeType', () => {
  // O Intl separa o "R$" do número com um espaço que não quebra a linha.
  const label = (income: Parameters<typeof describeIncomeType>[0]) =>
    describeIncomeType(income)?.replace(/ /g, ' ') ?? null;

  it('should describe how each type was informed', () => {
    const income = { amount: 6000, vacationDays: undefined, soldVacationDays: undefined };
    expect(label({ ...income, type: 'NET' })).toBeNull();
    expect(label({ ...income, type: 'GROSS_SALARY' })).toBe('Líquido do bruto de R$ 6.000,00');
    expect(label({ ...income, type: 'THIRTEENTH_SECOND' })).toBe(
      '2ª parcela do 13º · salário de R$ 6.000,00',
    );
    expect(label({ ...income, type: 'VACATION', vacationDays: 20, soldVacationDays: 10 })).toBe(
      'Férias de 20 dias + 10 vendidos · salário de R$ 6.000,00',
    );
    expect(label({ ...income, type: 'VACATION', vacationDays: 30, soldVacationDays: 0 })).toBe(
      'Férias de 30 dias · salário de R$ 6.000,00',
    );
  });
});
