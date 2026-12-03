import { firstStatementMonth, previewInstallments } from './installments';

describe('previewInstallments', () => {
  it('should give the remainder to the last installment, like the backend', () => {
    const amounts = previewInstallments(100, 3, '2026-12-01', 10).map((i) => i.amount);

    expect(amounts).toEqual([33.33, 33.33, 33.34]);
  });

  it('should avoid floating point errors', () => {
    const amounts = previewInstallments(0.3, 3, '2026-12-01', 10).map((i) => i.amount);

    expect(amounts).toEqual([0.1, 0.1, 0.1]);
  });

  it('should spread the installments over the following statements, crossing the year', () => {
    const months = previewInstallments(300, 3, '2026-11-20', 10).map((i) => i.statementMonth);

    expect(months).toEqual(['2026-12', '2027-01', '2027-02']);
  });
});

describe('firstStatementMonth', () => {
  it('should use the same month before the closing day', () => {
    expect(firstStatementMonth('2026-12-09', 10)).toBe('2026-12');
  });

  it('should use the next month on or after the closing day', () => {
    expect(firstStatementMonth('2026-12-10', 10)).toBe('2027-01');
  });

  it('should treat closing day 31 as the last day of short months', () => {
    expect(firstStatementMonth('2027-02-27', 31)).toBe('2027-02');
    expect(firstStatementMonth('2027-02-28', 31)).toBe('2027-03');
  });
});
