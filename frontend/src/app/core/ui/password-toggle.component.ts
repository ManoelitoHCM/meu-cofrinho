import { Component, ElementRef, inject, signal } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { eye, eyeOff } from 'ionicons/icons';

/**
 * Botão de mostrar e esconder a senha, no slot "end" de um ion-input:
 * `<ion-input type="password"><app-password-toggle slot="end" /></ion-input>`.
 *
 * Faz o mesmo que o ion-input-password-toggle do Ionic, que anuncia "Show password" em inglês ao leitor de
 * tela, sem opção de tradução (D-219). O nome fica fixo e o aria-pressed diz se a senha está à mostra.
 */
@Component({
  selector: 'app-password-toggle',
  imports: [IonButton, IonIcon],
  template: `
    <ion-button
      fill="clear"
      shape="round"
      type="button"
      aria-label="Mostrar senha"
      [attr.aria-pressed]="visible()"
      (pointerdown)="$event.preventDefault()"
      (click)="toggle()"
    >
      <ion-icon slot="icon-only" [name]="visible() ? 'eye-off' : 'eye'" aria-hidden="true" />
    </ion-button>
  `,
})
export class PasswordToggleComponent {
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  protected readonly visible = signal(false);

  constructor() {
    addIcons({ eye, eyeOff });
  }

  /** Troca o tipo do ion-input em volta: "text" mostra a senha, "password" esconde. */
  protected toggle(): void {
    const input = this.host.nativeElement.closest('ion-input');
    if (!input) {
      return;
    }
    this.visible.update((visible) => !visible);
    input.type = this.visible() ? 'text' : 'password';
  }
}
