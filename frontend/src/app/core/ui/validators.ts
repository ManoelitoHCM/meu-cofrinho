import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Limita o texto em bytes (UTF-8), não em caracteres. Espelha o @MaxUtf8Bytes da API: a senha
 * pode ter no máximo 72 bytes (limite do bcrypt), e letra acentuada ocupa 2 bytes, emoji 4.
 */
export function maxUtf8Bytes(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: unknown = control.value;
    if (typeof value !== 'string') {
      return null;
    }
    const bytes = new TextEncoder().encode(value).length;
    return bytes > max ? { maxUtf8Bytes: { max, actual: bytes } } : null;
  };
}
