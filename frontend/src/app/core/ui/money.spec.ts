import { FormControl } from '@angular/forms';

import { formatMoney, maskMoney, minMoney, parseMoney } from './money';

describe('maskMoney', () => {
  it('should treat the digits as cents, entering from the right', () => {
    expect(maskMoney('1')).toBe('0,01');
    expect(maskMoney('150')).toBe('1,50');
    expect(maskMoney('123456')).toBe('1.234,56');
  });

  it('should keep formatting while the person types over an already masked value', () => {
    expect(maskMoney('1,507')).toBe('15,07');
    expect(maskMoney('15,0')).toBe('1,50'); // apagou o último dígito
  });

  it('should ignore letters and leading zeros, and empty stays empty', () => {
    expect(maskMoney('0,00')).toBe('');
    expect(maskMoney('12a')).toBe('0,12');
    expect(maskMoney('')).toBe('');
  });

  it('should cap the number of digits', () => {
    expect(maskMoney('9'.repeat(15))).toBe('999.999.999,99');
  });
});

describe('parseMoney', () => {
  it('should read masked text, plain decimal text and numbers', () => {
    expect(parseMoney('1.234,56')).toBe(1234.56);
    expect(parseMoney('350.90')).toBe(350.9);
    expect(parseMoney(42.5)).toBe(42.5);
  });

  it('should return null when empty', () => {
    expect(parseMoney('')).toBeNull();
    expect(parseMoney(null)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('should format with two decimals in pt-BR', () => {
    expect(formatMoney(1500)).toBe('1.500,00');
    expect(formatMoney(0.5)).toBe('0,50');
  });
});

describe('minMoney', () => {
  it('should compare the parsed value, not the text', () => {
    const validator = minMoney(0.01);

    expect(validator(new FormControl('0,50'))).toBeNull();
    expect(validator(new FormControl('0,00'))).toEqual({ min: { min: 0.01, actual: 0 } });
    expect(validator(new FormControl(''))).toBeNull(); // vazio é com o Validators.required
  });
});
