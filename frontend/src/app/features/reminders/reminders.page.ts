import { Component, inject, signal } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  ToggleCustomEvent,
} from '@ionic/angular';

import { FeedbackService } from '../../core/ui/feedback.service';
import { ReminderSettings } from './reminders';
import { RemindersService } from './reminders.service';

/**
 * Perfil › Lembretes (D-201). Cada aviso liga e desliga sozinho; os ajustes valem para este
 * celular. Na web, a tela explica que os lembretes são do app Android.
 */
@Component({
  selector: 'app-reminders',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonText,
  ],
  styles: `
    .hint {
      margin: 16px 20px 0;
      font-size: 0.9rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/inicio/perfil" text="Perfil" />
        </ion-buttons>
        <ion-title>Lembretes</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (!reminders.available) {
        <ion-text color="medium">
          <p class="hint">
            Os lembretes chegam como notificação no app Android. No navegador, eles não funcionam.
          </p>
        </ion-text>
      }
      @if (denied()) {
        <ion-text color="danger">
          <p class="hint">
            O Android não deixou o app mostrar notificações. Permita em Configurações › Apps › Cabe
            no Cartão › Notificações e tente de novo.
          </p>
        </ion-text>
      }

      <ion-list inset>
        <ion-item>
          <ion-toggle
            [checked]="settings().closing"
            [disabled]="!reminders.available || busy()"
            (ionChange)="toggle('closing', $event)"
          >
            <ion-label>
              A fatura fecha amanhã
              <p>Na véspera do fechamento de cada cartão</p>
            </ion-label>
          </ion-toggle>
        </ion-item>
        <ion-item>
          <ion-toggle
            [checked]="settings().due"
            [disabled]="!reminders.available || busy()"
            (ionChange)="toggle('due', $event)"
          >
            <ion-label>
              A fatura vence em 3 dias
              <p>Para não pagar juros por esquecimento</p>
            </ion-label>
          </ion-toggle>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-item>
          <ion-toggle
            [checked]="settings().savings"
            [disabled]="!reminders.available || busy()"
            (ionChange)="toggle('savings', $event)"
          >
            <ion-label>
              Dia de guardar
              <p>Separar o que você planejou para as metas</p>
            </ion-label>
          </ion-toggle>
        </ion-item>
        @if (settings().savings) {
          <ion-item>
            <ion-select
              label="Todo dia"
              interface="popover"
              [value]="settings().savingsDay"
              [disabled]="busy()"
              (ionChange)="setSavingsDay($event.detail.value)"
            >
              @for (day of days; track day) {
                <ion-select-option [value]="day">{{ day }}</ion-select-option>
              }
            </ion-select>
          </ion-item>
        }
      </ion-list>

      <ion-note>
        <p class="hint">
          Os avisos chegam às 9h e não mostram valores, porque aparecem na tela de bloqueio. Eles
          ficam agendados neste celular e se atualizam toda vez que você abre o app.
        </p>
      </ion-note>
    </ion-content>
  `,
})
export class RemindersPage {
  protected readonly reminders = inject(RemindersService);
  private readonly feedback = inject(FeedbackService);

  protected readonly settings = this.reminders.settings;
  protected readonly busy = signal(false);
  protected readonly denied = signal(false);
  /** Até 28: todo mês tem. */
  protected readonly days = Array.from({ length: 28 }, (_, i) => i + 1);

  protected async toggle(
    key: 'closing' | 'due' | 'savings',
    event: ToggleCustomEvent,
  ): Promise<void> {
    await this.save({ [key]: event.detail.checked });
    // Sem permissão (ou com erro), o interruptor volta para o que está gravado.
    event.target.checked = this.settings()[key];
  }

  protected async setSavingsDay(day: number): Promise<void> {
    await this.save({ savingsDay: day });
  }

  private async save(patch: Partial<ReminderSettings>): Promise<void> {
    await this.feedback.run(this.busy, async () => {
      this.denied.set(!(await this.reminders.update({ ...this.settings(), ...patch })));
    });
  }
}
