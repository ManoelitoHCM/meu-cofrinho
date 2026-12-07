import { FormControl, FormGroup } from '@angular/forms';

import { SavingsGoalFormValue, parsePercent, savingsGoalRules, toSavingsGoalRequest } from './savings-goal.modal';

const group = (value: SavingsGoalFormValue) =>
  new FormGroup(Object.fromEntries(Object.entries(value).map(([key, v]) => [key, new FormControl(v)])));

describe('parsePercent', () => {
  it('should accept whole numbers from 1 to 100, as number or text', () => {
    expect(parsePercent(10)).toBe(10);
    expect(parsePercent('100')).toBe(100);
  });

  it('should reject empty, decimal and out of range values', () => {
    expect(parsePercent(null)).toBeNull();
    expect(parsePercent('')).toBeNull();
    expect(parsePercent(12.5)).toBeNull();
    expect(parsePercent(0)).toBeNull();
    expect(parsePercent(101)).toBeNull();
  });
});

describe('toSavingsGoalRequest', () => {
  it('should send only the field of the chosen mode', () => {
    expect(toSavingsGoalRequest({ mode: 'PERCENT', amount: '800,00', percent: '15' })).toEqual({
      mode: 'PERCENT',
      value: 15,
    });
    expect(toSavingsGoalRequest({ mode: 'AMOUNT', amount: '800,00', percent: '15' })).toEqual({
      mode: 'AMOUNT',
      value: 800,
    });
  });
});

describe('savingsGoalRules', () => {
  it('should validate only the field of the chosen mode', () => {
    expect(savingsGoalRules(group({ mode: 'PERCENT', amount: null, percent: 10 }))).toBeNull();
    expect(savingsGoalRules(group({ mode: 'PERCENT', amount: '800,00', percent: null }))).toEqual({
      percentInvalid: true,
    });
    expect(savingsGoalRules(group({ mode: 'AMOUNT', amount: '800,00', percent: null }))).toBeNull();
    expect(savingsGoalRules(group({ mode: 'AMOUNT', amount: '', percent: 10 }))).toEqual({ amountInvalid: true });
  });
});
