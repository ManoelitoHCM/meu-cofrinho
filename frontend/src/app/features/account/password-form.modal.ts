import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { PasswordToggleComponent } from '../../core/ui/password-toggle.component';
import { FeedbackService } from '../../core/ui/feedback.service';
import { maxUtf8Bytes } from '../../core/ui/validators';
import { AccountService } from './account.service';

/** Troca da senha (D-179): pede a atual, e os outros aparelhos saem da conta. Fecha com role 'saved'. */
@Component({
  selector: 'app-password-form',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    PasswordToggleComponent,
    IonNote,
    IonSpinner,
  ],
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()">Cancelar</ion-button>
        </ion-buttons>
        <ion-title>Senha</ion-title>
        <ion-buttons slot="end">
          <ion-button strong (click)="save()" [disabled]="busy()">
            @if (busy()) {
              <ion-spinner name="crescent" />
            } @else {
              Salvar
            }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <form [formGroup]="form" (ngSubmit)="save()">
        <ion-input
          formControlName="currentPassword"
          type="password"
          label="Senha atual"
          labelPlacement="stacked"
          fill="outline"
          autocomplete="current-password"
          errorText="Informe a senha atual."
        >
          <app-password-toggle slot="end" />
        </ion-input>
        <ion-input
          formControlName="newPassword"
          type="password"
          label="Senha nova"
          labelPlacement="stacked"
          fill="outline"
          autocomplete="new-password"
          helperText="De 8 a 72 caracteres."
          errorText="A senha precisa ter de 8 a 72 caracteres (acentos e emojis contam mais)."
        >
          <app-password-toggle slot="end" />
        </ion-input>
        <ion-note>Ao trocar, os outros aparelhos saem da conta. Este continua conectado.</ion-note>
        <button type="submit" hidden></button>
      </form>
    </ion-content>
  `,
})
export class PasswordFormModal {
  private readonly accounts = inject(AccountService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly busy = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    currentPassword: ['', Validators.required],
    newPassword: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(72), maxUtf8Bytes(72)],
    ],
  });

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = this.form.getRawValue();
    await this.feedback.run(this.busy, async () => {
      await this.accounts.changePassword(currentPassword, newPassword);
      await this.modalController.dismiss(null, 'saved');
    });
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }
}
