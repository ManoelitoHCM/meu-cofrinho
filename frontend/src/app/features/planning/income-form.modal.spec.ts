import { FormControl, FormGroup } from '@angular/forms';

import { IncomeFormValue, incomeRules, toIncomeRequest } from './income-form.modal';

const base: IncomeFormValue = {
  name: ' Salário ',
  amount: '5.000,00',
  frequency: 'MONTHLY',
  paymentMonth: 12,
  startMonth: '2026-12',
  endMonth: null,
};

const group = (value: IncomeFormValue) =>
  new FormGroup(Object.fromEntries(Object.entries(value).map(([key, v]) => [key, new FormControl(v)])));

describe('toIncomeRequest', () => {
  it('should drop the payment month of a monthly income and the empty end month', () => {
    expect(toIncomeRequest(base)).toEqual({
      name: 'Salário',
      amount: 5000,
      frequency: 'MONTHLY',
      paymentMonth: undefined,
      startMonth: '2026-12',
      endMonth: undefined,
    });
  });

  it('should keep the payment month of a yearly income', () => {
    expect(toIncomeRequest({ ...base, frequency: 'YEARLY' }).paymentMonth).toBe(12);
  });
});

describe('incomeRules', () => {
  it('should require the payment month for yearly incomes', () => {
    expect(incomeRules(group({ ...base, frequency: 'YEARLY', paymentMonth: null }))).toEqual({
      paymentMonthRequired: true,
    });
  });

  it('should reject an end month before the start month', () => {
    expect(incomeRules(group({ ...base, endMonth: '2026-11' }))).toEqual({ endBeforeStart: true });
    expect(incomeRules(group({ ...base, endMonth: '2026-12' }))).toBeNull();
  });
});
