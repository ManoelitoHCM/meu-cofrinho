import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Campos de valor com máscara de moeda, no padrão dos apps de banco: só dígitos, que entram
 * pela direita como centavos ("1", "15", "150" → 0,01 · 0,15 · 1,50). Assim não importa se o
 * teclado do celular tem vírgula ou ponto. O formulário guarda o texto ("1.234,56").
 */

/** Até 999.999.999,99: mais que isso é erro de digitação, não um gasto. */
const MAX_DIGITS = 11;

const formatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Número → texto do campo ("1234.5" → "1.234,50"). Para preencher o formulário ao editar. */
export function formatMoney(value: number): string {
  return formatter.format(value);
}

/** O que a pessoa digitou → texto formatado. Ignora tudo que não é dígito; vazio continua vazio. */
export function maskMoney(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS);
  return digits ? formatMoney(Number(digits) / 100) : '';
}

/**
 * Texto do campo (ou número) → valor para a API. Vazio vira null.
 * Lê os dígitos como centavos, então funciona com "1.234,56" e também com "1234.56".
 */
export function parseMoney(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') {
    return value;
  }
  const digits = (value ?? '').replace(/\D/g, '');
  return digits ? Number(digits) / 100 : null;
}

/** Como Validators.min, mas para o texto com máscara (Validators.min leria "0,50" como 0). */
export function minMoney(min: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = parseMoney(control.value);
    return value !== null && value < min ? { min: { min, actual: value } } : null;
  };
}
