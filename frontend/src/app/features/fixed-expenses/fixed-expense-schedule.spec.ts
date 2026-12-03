import { describeSchedule, isEnded } from './fixed-expense-schedule';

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
