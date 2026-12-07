import { FormControl } from '@angular/forms';

import { notInFuture, suggestedDeposit, toTravelDepositRequest } from './deposit.modal';

describe('toTravelDepositRequest', () => {
  it('should read the masked amount', () => {
    expect(toTravelDepositRequest({ amount: '1.428,58', depositDate: '2026-12-07' })).toEqual({
      amount: 1428.58,
      depositDate: '2026-12-07',
    });
  });
});

describe('suggestedDeposit', () => {
  it('should suggest what is missing from this month', () => {
    expect(suggestedDeposit({ status: 'ACTIVE', monthlyAmount: 1428.58, savedThisMonth: 0 })).toBe(1428.58);
    expect(suggestedDeposit({ status: 'ACTIVE', monthlyAmount: 1428.58, savedThisMonth: 1000.1 })).toBe(428.48);
  });

  it('should suggest nothing when the month is done or the goal is not active', () => {
    expect(suggestedDeposit({ status: 'ACTIVE', monthlyAmount: 500, savedThisMonth: 700 })).toBe(0);
    expect(suggestedDeposit({ status: 'REACHED', monthlyAmount: 0, savedThisMonth: 0 })).toBe(0);
    expect(suggestedDeposit({ status: 'EXPIRED', monthlyAmount: 0, savedThisMonth: 0 })).toBe(0);
  });
});

describe('notInFuture', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should accept today and past dates and reject future ones', () => {
    expect(notInFuture(new FormControl('2026-12-07'))).toBeNull();
    expect(notInFuture(new FormControl('2026-01-05'))).toBeNull();
    expect(notInFuture(new FormControl('2026-12-08'))).toEqual({ future: true });
  });
});
