import { FormControl, FormGroup } from '@angular/forms';

import { IncomeFormValue, incomeRules, previewParams, toIncomeRequest } from './income-form.modal';

const base: IncomeFormValue = {
  name: ' Salário ',
  amount: '5.000,00',
  type: 'NET',
  frequency: 'MONTHLY',
  paymentMonth: 12,
  startMonth: '2026-12',
  endMonth: null,
  vacationDays: 30,
  soldVacationDays: 0,
};

const vacation: IncomeFormValue = { ...base, type: 'VACATION', frequency: 'YEARLY', paymentMonth: 7 };

const group = (value: IncomeFormValue) =>
  new FormGroup(Object.fromEntries(Object.entries(value).map(([key, v]) => [key, new FormControl(v)])));

describe('toIncomeRequest', () => {
  it('should drop the payment month of a monthly income, the empty end month and the vacation days', () => {
    expect(toIncomeRequest(base)).toEqual({
      name: 'Salário',
      amount: 5000,
      type: 'NET',
      frequency: 'MONTHLY',
      paymentMonth: undefined,
      startMonth: '2026-12',
      endMonth: undefined,
      vacationDays: undefined,
      soldVacationDays: undefined,
    });
  });

  it('should keep the payment month of a yearly income', () => {
    expect(toIncomeRequest({ ...base, frequency: 'YEARLY' }).paymentMonth).toBe(12);
  });

  it('should keep the gross salary of a monthly income', () => {
    expect(toIncomeRequest({ ...base, type: 'GROSS_SALARY' }).type).toBe('GROSS_SALARY');
  });

  it('should send as net a type that does not fit the frequency', () => {
    expect(toIncomeRequest({ ...base, type: 'GROSS_SALARY', frequency: 'YEARLY' }).type).toBe('NET');
    expect(toIncomeRequest({ ...base, type: 'THIRTEENTH_SECOND' }).type).toBe('NET');
  });

  it('should send the vacation days, as numbers, only for vacations', () => {
    const request = toIncomeRequest({ ...vacation, vacationDays: '20', soldVacationDays: '10' });
    expect(request).toEqual(expect.objectContaining({ type: 'VACATION', vacationDays: 20, soldVacationDays: 10 }));
    expect(toIncomeRequest({ ...vacation, soldVacationDays: '' }).soldVacationDays).toBe(0);
    expect(toIncomeRequest({ ...vacation, type: 'THIRTEENTH_SINGLE' }).vacationDays).toBeUndefined();
  });
});

describe('previewParams', () => {
  it('should ask the estimate of a gross salary or a thirteenth installment', () => {
    expect(previewParams({ ...base, type: 'GROSS_SALARY', amount: '6.000,00' })).toEqual({
      type: 'GROSS_SALARY',
      salary: 6000,
    });
    expect(previewParams({ ...base, type: 'THIRTEENTH_SECOND', frequency: 'YEARLY' })).toEqual({
      type: 'THIRTEENTH_SECOND',
      salary: 5000,
    });
  });

  it('should send the vacation days typed as text', () => {
    expect(previewParams({ ...vacation, vacationDays: '20', soldVacationDays: '10' })).toEqual({
      type: 'VACATION',
      salary: 5000,
      vacationDays: 20,
      soldVacationDays: 10,
    });
  });

  it('should skip net, mismatched types and empty amounts', () => {
    expect(previewParams(base)).toBeNull();
    expect(previewParams({ ...base, type: 'GROSS_SALARY', frequency: 'YEARLY' })).toBeNull();
    expect(previewParams({ ...base, type: 'GROSS_SALARY', amount: null })).toBeNull();
    expect(previewParams({ ...base, type: 'GROSS_SALARY', amount: '0,00' })).toBeNull();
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

  it('should require the vacation days and limit them to 30 with the sold ones', () => {
    expect(incomeRules(group(vacation))).toBeNull();
    expect(incomeRules(group({ ...vacation, vacationDays: '' }))).toEqual({ vacationDaysRequired: true });
    expect(incomeRules(group({ ...vacation, vacationDays: 25, soldVacationDays: 10 }))).toEqual({
      vacationTooLong: true,
    });
    expect(incomeRules(group({ ...vacation, vacationDays: 20, soldVacationDays: 10 }))).toBeNull();
  });

  it('should ignore the vacation days of other types', () => {
    expect(incomeRules(group({ ...base, vacationDays: null }))).toBeNull();
  });
});
