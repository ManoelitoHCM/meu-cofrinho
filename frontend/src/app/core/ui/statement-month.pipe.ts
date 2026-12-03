import { formatDate } from '@angular/common';
import { LOCALE_ID, Pipe, PipeTransform, inject } from '@angular/core';

/**
 * Mês de fatura ("2027-03") por extenso.
 * - long: "março de 2027" (frases: "1ª parcela na fatura de março de 2027")
 * - short: "mar/27" (listas e tabelas)
 */
@Pipe({ name: 'statementMonth' })
export class StatementMonthPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(month: string | null | undefined, format: 'long' | 'short' = 'long'): string {
    if (!month) {
      return '';
    }
    // Dia 15 evita que o fuso horário empurre a data para o mês vizinho.
    const date = `${month}-15T12:00:00`;
    if (format === 'long') {
      return formatDate(date, "MMMM 'de' yyyy", this.locale);
    }
    return formatDate(date, 'MMM/yy', this.locale).replace('.', '');
  }
}
