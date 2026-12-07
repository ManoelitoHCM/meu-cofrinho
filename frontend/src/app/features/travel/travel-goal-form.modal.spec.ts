import { FormControl } from '@angular/forms';

import { toTravelGoalRequest, travelDateRule } from './travel-goal-form.modal';

describe('toTravelGoalRequest', () => {
  it('should trim the name and read the masked amount', () => {
    expect(
      toTravelGoalRequest({
        name: '  Chile ',
        targetAmount: '12.000,00',
        travelDate: '2027-07-15',
        shared: true,
      }),
    ).toEqual({
      name: 'Chile',
      targetAmount: 12000,
      travelDate: '2027-07-15',
      shared: true,
    });
  });
});

describe('travelDateRule', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should reject a past date on a new goal', () => {
    const rule = travelDateRule();
    expect(rule(new FormControl('2026-12-06'))).toEqual({ past: true });
    expect(rule(new FormControl('2026-12-07'))).toBeNull();
    expect(rule(new FormControl(''))).toBeNull();
  });

  it('should keep accepting the saved date when editing', () => {
    const rule = travelDateRule('2026-11-20');
    expect(rule(new FormControl('2026-11-20'))).toBeNull();
    expect(rule(new FormControl('2026-11-21'))).toEqual({ past: true });
  });
});
