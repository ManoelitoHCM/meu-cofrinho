import { closingDateOf, dueDateOf, statementMonthFor } from './billing-cycle';

describe('billing cycle', () => {
  /** Vence dia 5 e fecha 7 dias antes, como o Nubank. */
  const due5 = { dueDay: 5, closingDaysBeforeDue: 7 };

  it('should move the closing date with the length of the month', () => {
    expect(closingDateOf('2027-02', due5)).toBe('2027-02-26');
    expect(closingDateOf('2027-03', due5)).toBe('2027-03-29');
    expect(closingDateOf('2027-04', due5)).toBe('2027-04-28');
    expect(dueDateOf('2027-02', due5)).toBe('2027-03-05');
  });

  it('should put purchases from the closing day on in the next statement', () => {
    expect(statementMonthFor('2027-02-25', due5)).toBe('2027-02');
    expect(statementMonthFor('2027-02-26', due5)).toBe('2027-03');
  });

  it('should close in the same month when the due day is mid-month', () => {
    const due17 = { dueDay: 17, closingDaysBeforeDue: 7 };

    expect(closingDateOf('2027-03', due17)).toBe('2027-03-10');
    expect(statementMonthFor('2027-03-09', due17)).toBe('2027-03');
    expect(statementMonthFor('2027-12-15', due17)).toBe('2028-01');
  });

  it('should use the last day of short months for due day 31', () => {
    const due31 = { dueDay: 31, closingDaysBeforeDue: 7 };

    expect(dueDateOf('2027-02', due31)).toBe('2027-02-28');
    expect(closingDateOf('2027-02', due31)).toBe('2027-02-21');
  });

  it('should have one closing per month, always after the previous one', () => {
    for (let dueDay = 1; dueDay <= 31; dueDay++) {
      for (let days = 1; days <= 15; days++) {
        const cycle = { dueDay, closingDaysBeforeDue: days };
        for (let i = 0; i < 24; i++) {
          const month = `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
          const next = `${2027 + Math.floor((i + 1) / 12)}-${String(((i + 1) % 12) + 1).padStart(2, '0')}`;
          expect(closingDateOf(month, cycle).startsWith(month)).toBe(true);
          expect(closingDateOf(next, cycle) > closingDateOf(month, cycle)).toBe(true);
        }
      }
    }
  });
});
