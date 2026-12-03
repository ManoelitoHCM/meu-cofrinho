import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonInputPasswordToggle, IonSpinner, IonText } from '@ionic/angular';

import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';

/** As regras dos campos espelham o RegisterRequest da API, para o erro aparecer antes do envio. */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, IonContent, IonInput, IonInputPasswordToggle, IonButton, IonSpinner, IonText],
  styleUrl: './auth-page.scss',
  template: `
    <ion-content class="ion-padding">
      <main class="auth">
        <img class="logo" src="icons/icon-192.png" alt="" width="72" height="72" />
        <h1>Criar conta</h1>
        <p class="subtitle">Leva menos de um minuto.</p>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <ion-input
            formControlName="name"
            label="Nome"
            labelPlacement="stacked"
            fill="outline"
            autocomplete="name"
            [maxlength]="100"
            errorText="Informe seu nome."
          />
          <ion-input
            formControlName="email"
            label="E-mail"
            labelPlacement="stacked"
            fill="outline"
            type="email"
            inputmode="email"
            autocomplete="email"
            errorText="Informe um e-mail válido."
          />
          <ion-input
            formControlName="password"
            label="Senha"
            labelPlacement="stacked"
            fill="outline"
            type="password"
            autocomplete="new-password"
            helperText="Mínimo de 8 caracteres."
            errorText="A senha precisa ter de 8 a 72 caracteres."
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>

          @if (error(); as message) {
            <ion-text color="danger"><p role="alert">{{ message }}</p></ion-text>
          }

          <ion-button type="submit" expand="block" [disabled]="submitting()">
            @if (submitting()) {
              <ion-spinner name="crescent" />
            } @else {
              Criar conta
            }
          </ion-button>
        </form>

        <p class="switch">Já tem conta? <a routerLink="/login">Entrar</a></p>
      </main>
    </ion-content>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.auth.register(this.form.getRawValue());
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
