import { Component, OnInit, inject, input, signal } from '@angular/core';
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
import { AccountService } from './account.service';

/** Troca do e-mail de login, confirmada com a senha (D-179). Fecha com role 'saved' e a pessoa atualizada. */
@Component({
  selector: 'app-email-form',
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
        <ion-title>E-mail</ion-title>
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
        <ion-note>O e-mail é o seu login. Para trocá-lo, confirme com a senha.</ion-note>
        <ion-input
          formControlName="email"
          type="email"
          label="E-mail novo"
          labelPlacement="stacked"
          fill="outline"
          autocomplete="email"
          inputmode="email"
          [maxlength]="255"
          errorText="Informe um e-mail válido."
        />
        <ion-input
          formControlName="password"
          type="password"
          label="Senha"
          labelPlacement="stacked"
          fill="outline"
          autocomplete="current-password"
          errorText="Informe sua senha."
        >
          <app-password-toggle slot="end" />
        </ion-input>
        <button type="submit" hidden></button>
      </form>
    </ion-content>
  `,
})
export class EmailFormModal implements OnInit {
  readonly currentEmail = input.required<string>();

  private readonly accounts = inject(AccountService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly busy = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', Validators.required],
  });

  ngOnInit(): void {
    this.form.controls.email.setValue(this.currentEmail());
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    await this.feedback.run(this.busy, async () => {
      await this.modalController.dismiss(
        await this.accounts.changeEmail(email.trim(), password),
        'saved',
      );
    });
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, 'cancel');
  }
}
