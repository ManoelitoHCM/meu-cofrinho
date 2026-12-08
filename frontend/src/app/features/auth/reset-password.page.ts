import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSpinner, IonText } from '@ionic/angular';

import { PasswordToggleComponent } from '../../core/ui/password-toggle.component';
import { Api } from '../../core/api/generated/api';
import { passwordResetConfirm } from '../../core/api/generated/functions';
import { problemMessage, problemStatus } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/ui/feedback.service';
import { maxUtf8Bytes } from '../../core/ui/validators';

/**
 * Cria a senha nova a partir do link do e-mail (/redefinir-senha?token=..., D-206).
 * Sem guarda de rota: o link pode ser aberto num aparelho com a conta aberta. Depois de salvar,
 * a API encerra todas as sessões, e a tela leva para o login.
 */
@Component({
  selector: 'app-reset-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonContent,
    IonInput,
    PasswordToggleComponent,
    IonButton,
    IonSpinner,
    IonText,
  ],
  styleUrl: './auth-page.scss',
  template: `
    <ion-content class="ion-padding">
      <main class="auth">
        <img class="logo" src="icons/icon-192.png" alt="" width="72" height="72" />
        <h1>Senha nova</h1>
        <p class="subtitle">Escolha a senha que vai usar para entrar.</p>

        @if (!token() || expired()) {
          <ion-text color="danger">
            <p role="alert">
              {{
                error() ??
                  'Este link está incompleto. Copie o endereço inteiro do e-mail ou peça um novo.'
              }}
            </p>
          </ion-text>
          <ion-button expand="block" routerLink="/recuperar-senha">Pedir um link novo</ion-button>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()">
            <ion-input
              formControlName="newPassword"
              label="Senha nova"
              labelPlacement="stacked"
              fill="outline"
              type="password"
              autocomplete="new-password"
              helperText="Mínimo de 8 caracteres."
              errorText="A senha precisa ter de 8 a 72 caracteres (acentos e emojis contam mais)."
            >
              <app-password-toggle slot="end" />
            </ion-input>

            @if (error(); as message) {
              <ion-text color="danger"
                ><p role="alert">{{ message }}</p></ion-text
              >
            }

            <ion-button type="submit" expand="block" [disabled]="submitting()">
              @if (submitting()) {
                <ion-spinner name="crescent" />
              } @else {
                Salvar senha nova
              }
            </ion-button>
          </form>
        }

        <p class="switch"><a routerLink="/login">Voltar para o login</a></p>
      </main>
    </ion-content>
  `,
})
export class ResetPasswordPage {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);

  /** Vem do ?token= do link (withComponentInputBinding). */
  readonly token = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    newPassword: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(72), maxUtf8Bytes(72)],
    ],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly expired = signal(false);

  async submit(): Promise<void> {
    const token = this.token();
    if (!token || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.api.invoke(passwordResetConfirm, {
        body: { token, newPassword: this.form.controls.newPassword.value },
      });
    } catch (error) {
      // 422: o link já foi usado, venceu ou foi trocado por outro pedido.
      this.expired.set(problemStatus(error) === 422);
      this.error.set(problemMessage(error));
      this.submitting.set(false);
      return;
    }
    // A API já encerrou todas as sessões; se a conta estava aberta aqui, limpa a sessão local também.
    if (this.auth.isAuthenticated()) {
      await this.auth.logout();
    } else {
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    }
    await this.feedback.success('Senha nova salva. Entre com ela.');
  }
}
