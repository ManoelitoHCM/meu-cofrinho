import { Directive, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

import { maskMoney } from './money';

/**
 * Máscara de moeda num ion-input: `<ion-input appMoneyMask formControlName="valor" />`.
 * A cada tecla, troca o valor do controle pelo texto formatado; o próprio Ionic então mostra
 * esse texto no campo. Teclado numérico e type="text" (o type="number" não aceita "1.234,56").
 */
@Directive({
  selector: 'ion-input[appMoneyMask]',
  host: {
    type: 'text',
    inputmode: 'numeric',
    '(ionInput)': 'onInput($event)',
  },
})
export class MoneyMaskDirective {
  private readonly control = inject(NgControl, { self: true });

  protected onInput(event: Event): void {
    const input = event.target as HTMLIonInputElement;
    const masked = maskMoney(String(input.value ?? ''));
    // Também escreve direto no campo: se o texto formatado não mudou (ex.: digitou uma letra),
    // o controle não avisaria o ion-input, e a letra ficaria na tela.
    input.value = masked;
    this.control.control?.setValue(masked);
  }
}
