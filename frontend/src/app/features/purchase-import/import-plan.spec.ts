import { ImportLine, guessStatementMonth, planImport, shiftDate } from './import-plan';

/** Vence dia 10 e fecha 7 dias antes (dia 3): compra até o dia 2 entra na fatura do mês. */
const CYCLE = { dueDay: 10, closingDaysBeforeDue: 7 };

function line(
  date: string,
  amount: number,
  installment: [number, number] | null = null,
): ImportLine {
  return {
    key: `${date}-${amount}`,
    row: 1,
    date,
    description: 'Loja',
    amount,
    installment: installment ? { current: installment[0], total: installment[1] } : null,
  };
}

describe('guessStatementMonth', () => {
  it('escolhe a fatura mais comum entre as compras à vista', () => {
    const lines = [
      line('2026-11-05', 10), // fatura de dezembro
      line('2026-11-20', 10), // dezembro
      line('2026-12-01', 10), // dezembro
      line('2026-06-01', 100, [6, 10]), // data da compra original: não conta
    ];

    expect(guessStatementMonth(lines, CYCLE)).toBe('2026-12');
  });

  it('não acha fatura sem linhas', () => {
    expect(guessStatementMonth([], CYCLE)).toBeNull();
  });
});

describe('planImport', () => {
  it('lança a compra à vista na data dela', () => {
    const [planned] = planImport([line('2026-11-20', 45.9)], CYCLE, '2026-12', []);

    expect(planned.request).toEqual({
      description: 'Loja',
      totalAmount: 45.9,
      installmentCount: 1,
      purchaseDate: '2026-11-20',
    });
    expect(planned.firstStatementMonth).toBe('2026-12');
    expect(planned.duplicate).toBe(false);
    expect(planned.problem).toBeNull();
  });

  it('lança a parcelada inteira, mantendo a data da compra original', () => {
    // 2/10 na fatura de dezembro: a 1ª foi em novembro, e 2026-10-20 cai na fatura de novembro.
    const [planned] = planImport([line('2026-10-20', 150, [2, 10])], CYCLE, '2026-12', []);

    expect(planned.request.totalAmount).toBe(1500);
    expect(planned.request.installmentCount).toBe(10);
    expect(planned.request.purchaseDate).toBe('2026-10-20');
    expect(planned.firstStatementMonth).toBe('2026-11');
  });

  it('volta a data quando o banco mostra a data do lançamento', () => {
    // 3/5 com a data do mês da fatura: a compra foi dois meses antes.
    const [planned] = planImport([line('2026-11-20', 200, [3, 5])], CYCLE, '2026-12', []);

    expect(planned.request.purchaseDate).toBe('2026-09-20');
    expect(planned.firstStatementMonth).toBe('2026-10');
  });

  it('reconhece a compra já lançada, uma linha para cada', () => {
    const existing = [
      { installmentCount: 1, totalAmount: 12, firstStatementMonth: '2026-12' },
      { installmentCount: 10, totalAmount: 1500.03, firstStatementMonth: '2026-11' },
    ];
    const lines = [
      line('2026-11-20', 12),
      line('2026-11-21', 12),
      line('2026-10-20', 150, [2, 10]),
    ];

    const planned = planImport(lines, CYCLE, '2026-12', existing);

    expect(planned.map((item) => item.duplicate)).toEqual([true, false, true]);
  });

  it('não importa mais parcelas do que o app aceita', () => {
    const [planned] = planImport([line('2026-11-20', 10, [2, 36])], CYCLE, '2026-12', []);

    expect(planned.problem).toBe('Mais de 24 parcelas: lance à mão.');
  });
});

describe('shiftDate', () => {
  it('anda meses e ajusta o fim do mês', () => {
    expect(shiftDate('2026-03-31', -1)).toBe('2026-02-28');
    expect(shiftDate('2026-01-15', -2)).toBe('2025-11-15');
    expect(shiftDate('2026-11-30', 3)).toBe('2027-02-28');
  });
});
