import { chargeDateIn, describeSchedule, isEnded, occursIn } from './fixed-expense-schedule';

describe('describeSchedule', () => {
  it('should describe monthly and yearly bills', () => {
    expect(describeSchedule({ frequency: 'MONTHLY', dueDay: 10 })).toBe('Todo mês, dia 10');
    expect(describeSchedule({ frequency: 'YEARLY', dueDay: 5, dueMonth: 3 })).toBe('Todo ano em março, dia 5');
  });
});

describe('isEnded', () => {
  it('should be ended only after the final month', () => {
    expect(isEnded({ endMonth: '2026-11' }, '2026-12')).toBe(true);
    expect(isEnded({ endMonth: '2026-12' }, '2026-12')).toBe(false);
    expect(isEnded({ endMonth: null }, '2026-12')).toBe(false);
  });
});

describe('occursIn', () => {
  const monthly = { frequency: 'MONTHLY' as const, dueDay: 10, startMonth: '2026-12', endMonth: '2027-03' };

  it('should respect the start and end months, both included', () => {
    expect(occursIn(monthly, '2026-11')).toBe(false);
    expect(occursIn(monthly, '2026-12')).toBe(true);
    expect(occursIn(monthly, '2027-03')).toBe(true);
    expect(occursIn(monthly, '2027-04')).toBe(false);
  });

  it('should place a yearly bill only in its due month', () => {
    const yearly = { frequency: 'YEARLY' as const, dueDay: 20, dueMonth: 3, startMonth: '2026-01', endMonth: null };

    expect(occursIn(yearly, '2027-03')).toBe(true);
    expect(occursIn(yearly, '2027-04')).toBe(false);
  });
});

describe('chargeDateIn', () => {
  it('should use the last day of short months', () => {
    expect(chargeDateIn({ dueDay: 31 }, '2027-02')).toBe('2027-02-28');
    expect(chargeDateIn({ dueDay: 5 }, '2027-02')).toBe('2027-02-05');
  });
});
