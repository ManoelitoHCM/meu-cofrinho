import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSpinner, IonText } from '@ionic/angular';

import { ApiWakeUp } from '../../core/api/api-wake-up';
import { Api } from '../../core/api/generated/api';
import { passwordResetRequest } from '../../core/api/generated/functions';
import { problemMessage, problemStatus } from '../../core/api/problem-message';
import { CONTACT_EMAIL } from '../../core/contact';

/**
 * Pede o link para criar uma senha nova (D-206). A resposta é a mesma com ou sem conta no e-mail:
 * a tela nunca diz se o e-mail está cadastrado. Enquanto o envio de e-mail não estiver ligado,
 * a API responde 503 e a tela mostra o e-mail de contato.
 */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, IonContent, IonInput, IonButton, IonSpinner, IonText],
  styleUrl: './auth-page.scss',
  styles: `
    .sent {
      padding: 20px;
      border-radius: var(--app-radius);
      background: var(--app-surface);
      box-shadow: var(--app-shadow);
      border: 1px solid var(--app-card-border);
      text-align: start;
    }
    .sent p {
      margin: 0 0 12px;
    }
    .sent p:last-child {
      margin-bottom: 0;
      color: var(--ion-color-medium);
      font-size: 0.9rem;
    }
  `,
  template: `
    <ion-content class="ion-padding">
      <main class="auth">
        <img class="logo" src="icons/icon-192.png" alt="" width="72" height="72" />
        <h1>Esqueci minha senha</h1>
        <p class="subtitle">Enviamos um link para você criar uma senha nova.</p>

        @if (sentTo(); as email) {
          <section class="sent" role="status">
            <p>
              Se houver uma conta com <strong>{{ email }}</strong>, o link chega nesse e-mail em
              alguns minutos.
            </p>
            <p>
              Ele vale por 30 minutos e só uma vez. Não chegou? Veja a caixa de spam ou peça de
              novo.
            </p>
          </section>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()">
            <ion-input
              formControlName="email"
              label="E-mail da conta"
              labelPlacement="stacked"
              fill="outline"
              type="email"
              inputmode="email"
              autocomplete="email"
              errorText="Informe um e-mail válido."
            />

            @if (error(); as message) {
              <ion-text color="danger">
                <p role="alert">{{ message }}</p>
                @if (unavailable()) {
                  <p>
                    <a [href]="'mailto:' + contactEmail">{{ contactEmail }}</a>
                  </p>
                }
              </ion-text>
            }

            <ion-button type="submit" expand="block" [disabled]="submitting()">
              @if (submitting()) {
                <ion-spinner name="crescent" />
              } @else {
                Enviar link
              }
            </ion-button>
          </form>
        }

        <p class="switch">Lembrou a senha? <a routerLink="/login">Entrar</a></p>
      </main>
    </ion-content>
  `,
})
export class ForgotPasswordPage {
  private readonly api = inject(Api);

  protected readonly contactEmail = CONTACT_EMAIL;
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly unavailable = signal(false);
  protected readonly sentTo = signal<string | null>(null);

  constructor() {
    // A API pode estar dormindo: acorda enquanto a pessoa digita (D-182).
    inject(ApiWakeUp).wake();
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const email = this.form.controls.email.value.trim();
    this.submitting.set(true);
    this.error.set(null);
    this.unavailable.set(false);
    try {
      await this.api.invoke(passwordResetRequest, { body: { email } });
      this.sentTo.set(email);
    } catch (error) {
      // 503: o envio de e-mail ainda não está ligado nesta instalação.
      this.unavailable.set(problemStatus(error) === 503);
      this.error.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
