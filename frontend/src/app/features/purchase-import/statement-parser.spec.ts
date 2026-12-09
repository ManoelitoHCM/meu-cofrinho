import {
  StatementFormatError,
  decodeStatement,
  parseAmount,
  parseDate,
  parseStatement,
  splitInstallment,
} from './statement-parser';

describe('parseStatement', () => {
  it('lê o CSV do Nubank (vírgula, data ISO, compras positivas)', () => {
    const csv = [
      'date,title,amount',
      '2026-11-03,Padaria Pão Quente,12.50',
      '2026-10-15,Loja de Móveis - Parcela 2/10,150.00',
      '2026-11-05,Pagamento recebido,-500.00',
    ].join('\n');

    const result = parseStatement(csv);

    expect(result.format).toBe('csv');
    expect(result.skipped).toBe(1);
    expect(result.lines).toEqual([
      {
        row: 2,
        date: '2026-11-03',
        description: 'Padaria Pão Quente',
        amount: 12.5,
        installment: null,
      },
      {
        row: 3,
        date: '2026-10-15',
        description: 'Loja de Móveis',
        amount: 150,
        installment: { current: 2, total: 10 },
      },
    ]);
  });

  it('lê CSV com ponto e vírgula, aspas, R$ e título antes do cabeçalho', () => {
    const csv = [
      'Fatura do cartão',
      '"Data";"Lançamento";"Categoria";"Valor"',
      '"03/11/2026";"Mercado; Centro";"Supermercado";"R$ 1.234,56"',
      '"04/11/26";"Farmácia";"Saúde";"R$ 45,90"',
      '"sem data";"???";"";"R$ 1,00"',
    ].join('\r\n');

    const result = parseStatement(csv);

    expect(result.lines.map((line) => [line.date, line.description, line.amount])).toEqual([
      ['2026-11-03', 'Mercado; Centro', 1234.56],
      ['2026-11-04', 'Farmácia', 45.9],
    ]);
    expect(result.invalid).toEqual([5]);
  });

  it('ignora a coluna em dólar e usa a de reais', () => {
    const csv = [
      'data;descricao;valor em US$;valor em R$',
      '01/11/2026;Loja online;10,00;55,00',
    ].join('\n');

    expect(parseStatement(csv).lines[0].amount).toBe(55);
  });

  it('lê OFX sem tags de fechamento, com compras negativas', () => {
    const ofx = `OFXHEADER:100
DATA:OFXSGML
<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261103120000[-3:BRT]<TRNAMT>-45.90<MEMO>POSTO &amp; CIA
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261104<TRNAMT>-200.00<MEMO>LOJA X PARC 03/05
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261105<TRNAMT>800.00<MEMO>PAGAMENTO
</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;

    const result = parseStatement(ofx);

    expect(result.format).toBe('ofx');
    expect(result.skipped).toBe(1);
    expect(result.lines).toEqual([
      { row: 1, date: '2026-11-03', description: 'POSTO & CIA', amount: 45.9, installment: null },
      {
        row: 2,
        date: '2026-11-04',
        description: 'LOJA X',
        amount: 200,
        installment: { current: 3, total: 5 },
      },
    ]);
  });

  it('lê OFX em XML, com as tags fechadas', () => {
    const ofx =
      '<OFX><STMTTRN><DTPOSTED>20261103</DTPOSTED><TRNAMT>-10.00</TRNAMT><NAME>CAFE</NAME></STMTTRN>' +
      '<STMTTRN><DTPOSTED>20261104</DTPOSTED><TRNAMT>-20.00</TRNAMT><NAME>BAR</NAME></STMTTRN></OFX>';

    expect(parseStatement(ofx).lines.map((line) => line.description)).toEqual(['CAFE', 'BAR']);
  });

  it('recusa arquivo sem as colunas ou sem compras', () => {
    expect(() => parseStatement('nome,idade\nAna,30')).toThrow(StatementFormatError);
    expect(() => parseStatement('date,title,amount\n')).toThrow(
      'Não encontramos compras no arquivo.',
    );
  });
});

describe('parseAmount', () => {
  it('entende os jeitos comuns de escrever valor', () => {
    expect(parseAmount('R$ 1.234,56')).toBe(1234.56);
    expect(parseAmount('1,234.56')).toBe(1234.56);
    expect(parseAmount('-45,90')).toBe(-45.9);
    expect(parseAmount('-R$ 45,90')).toBe(-45.9);
    expect(parseAmount('(45,90)')).toBe(-45.9);
    expect(parseAmount('45,90-')).toBe(-45.9);
    expect(parseAmount('12')).toBe(12);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('parseDate', () => {
  it('aceita ISO e o formato brasileiro, e recusa data impossível', () => {
    expect(parseDate('2026-11-03')).toBe('2026-11-03');
    expect(parseDate('2026-11-03T10:00:00')).toBe('2026-11-03');
    expect(parseDate('3/11/2026')).toBe('2026-11-03');
    expect(parseDate('03/11/26')).toBe('2026-11-03');
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('03/11')).toBeNull();
  });
});

describe('splitInstallment', () => {
  it('separa a parcela da descrição', () => {
    expect(splitInstallment('Loja - Parcela 2/10')).toEqual({
      description: 'Loja',
      installment: { current: 2, total: 10 },
    });
    expect(splitInstallment('Loja parcela 2 de 3')).toEqual({
      description: 'Loja',
      installment: { current: 2, total: 3 },
    });
    expect(splitInstallment('MAGAZINE 01/12')).toEqual({
      description: 'MAGAZINE',
      installment: { current: 1, total: 12 },
    });
    expect(splitInstallment('Loja (3/4)').installment).toEqual({ current: 3, total: 4 });
  });

  it('não confunde números que não são parcela', () => {
    expect(splitInstallment('Restaurante 1/2 porção extra').installment).toBeNull();
    expect(splitInstallment('Loja 5/3').installment).toBeNull();
    expect(splitInstallment('Assinatura 1/1').installment).toBeNull();
  });

  it('não trava com milhares de espaços seguidos (arquivo adulterado)', () => {
    const start = performance.now();

    expect(splitInstallment(`Loja${' '.repeat(100_000)}Centro 2/10`)).toEqual({
      description: 'Loja Centro',
      installment: { current: 2, total: 10 },
    });
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});

describe('decodeStatement', () => {
  it('lê UTF-8 e cai para Windows-1252 quando os bytes não são UTF-8', () => {
    const utf8 = new TextEncoder().encode('﻿descrição').buffer;
    const latin1 = new Uint8Array([0x64, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]).buffer;

    expect(decodeStatement(utf8)).toBe('descrição');
    expect(decodeStatement(latin1)).toBe('descrição');
  });
});
