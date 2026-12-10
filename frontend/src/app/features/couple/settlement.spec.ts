import { balanceHeadline, partnerPercent, percent, settlementText, splitLabel } from './settlement';

describe('settlement', () => {
  const half = {
    month: '2026-11',
    partnerName: 'Bruno',
    myPaid: 300,
    partnerPaid: 100,
    byIncome: false,
    mySharePercent: 50,
    myPart: 200,
    partnerPart: 200,
    balance: 100,
  };

  it('diz quem deve a quem', () => {
    expect(balanceHeadline(half)).toBe('Bruno te deve R$ 100,00');
    expect(balanceHeadline({ ...half, balance: -42.5 })).toBe('Você deve R$ 42,50 para Bruno');
    expect(balanceHeadline({ ...half, balance: 0 })).toBe('Vocês estão quites');
  });

  it('mostra a divisão meio a meio ou pela renda', () => {
    expect(splitLabel(half)).toBe('Meio a meio');
    expect(splitLabel({ ...half, byIncome: true, mySharePercent: 33.33 })).toBe(
      'Pela renda: você 33,33%, Bruno 66,67%',
    );
  });

  it('formata a porcentagem sem erro de ponto flutuante', () => {
    expect(percent(60)).toBe('60%');
    expect(partnerPercent(33.33)).toBe(66.67);
    expect(partnerPercent(60)).toBe(40);
  });

  it('monta a mensagem para o parceiro só com totais', () => {
    expect(settlementText(half)).toBe(
      [
        '*Cabe no Cartão · acerto de novembro*',
        '',
        'Nas categorias do casal, eu paguei R$ 300,00 e você, R$ 100,00.',
        'Dividindo meio a meio, a minha parte é R$ 200,00 e a sua, R$ 200,00.',
        '*Você me deve R$ 100,00.*',
      ].join('\n'),
    );
  });

  it('usa a renda e o sentido certo do saldo na mensagem', () => {
    const text = settlementText({
      ...half,
      myPaid: 0,
      partnerPaid: 1000,
      byIncome: true,
      mySharePercent: 60,
      myPart: 600,
      partnerPart: 400,
      balance: -600,
    });
    expect(text).toContain(
      'Dividindo pela renda (60% eu, 40% você), a minha parte é R$ 600,00 e a sua, R$ 400,00.',
    );
    expect(text).toContain('*Eu te devo R$ 600,00.*');
  });
});
