import { previewInstallments } from './installments';

/** Vence dia 17 e fecha 7 dias antes: o fechamento é sempre no dia 10. */
const closesOn10 = { dueDay: 17, closingDaysBeforeDue: 7 };

describe('previewInstallments', () => {
  it('should give the remainder to the last installment, like the backend', () => {
    const amounts = previewInstallments(100, 3, '2026-12-01', closesOn10).map((i) => i.amount);

    expect(amounts).toEqual([33.33, 33.33, 33.34]);
  });

  it('should avoid floating point errors', () => {
    const amounts = previewInstallments(0.3, 3, '2026-12-01', closesOn10).map((i) => i.amount);

    expect(amounts).toEqual([0.1, 0.1, 0.1]);
  });

  it('should spread the installments over the following statements, crossing the year', () => {
    const months = previewInstallments(300, 3, '2026-11-20', closesOn10).map((i) => i.statementMonth);

    expect(months).toEqual(['2026-12', '2027-01', '2027-02']);
  });
});
