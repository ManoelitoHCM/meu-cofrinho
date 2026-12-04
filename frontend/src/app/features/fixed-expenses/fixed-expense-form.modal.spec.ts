import { FormControl, FormGroup } from '@angular/forms';

import { FixedExpenseFormValue, fixedExpenseRules, toFixedExpenseRequest } from './fixed-expense-form.modal';

const base: FixedExpenseFormValue = {
  name: ' Internet ',
  amount: '120,00',
  frequency: 'MONTHLY',
  dueDay: '10',
  dueMonth: 3,
  startMonth: '2026-12',
  endMonth: null,
  cardId: null,
  categoryId: null,
};

const group = (value: FixedExpenseFormValue) =>
  new FormGroup(Object.fromEntries(Object.entries(value).map(([key, v]) => [key, new FormControl(v)])));

describe('toFixedExpenseRequest', () => {
  it('should drop the due month of a monthly bill and empty optional fields', () => {
    expect(toFixedExpenseRequest(base)).toEqual({
      name: 'Internet',
      amount: 120,
      frequency: 'MONTHLY',
      dueDay: 10,
      dueMonth: undefined,
      startMonth: '2026-12',
      endMonth: undefined,
      cardId: undefined,
      categoryId: undefined,
    });
  });

  it('should keep the due month of a yearly bill', () => {
    expect(toFixedExpenseRequest({ ...base, frequency: 'YEARLY' }).dueMonth).toBe(3);
  });
});

describe('fixedExpenseRules', () => {
  it('should require the due month for yearly bills', () => {
    expect(fixedExpenseRules(group({ ...base, frequency: 'YEARLY', dueMonth: null }))).toEqual({
      dueMonthRequired: true,
    });
  });

  it('should reject an end month before the start month', () => {
    expect(fixedExpenseRules(group({ ...base, endMonth: '2026-11' }))).toEqual({ endBeforeStart: true });
    expect(fixedExpenseRules(group({ ...base, endMonth: '2026-12' }))).toBeNull();
  });
});
