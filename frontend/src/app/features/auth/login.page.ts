import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonInputPasswordToggle, IonSpinner, IonText } from '@ionic/angular';

import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, IonContent, IonInput, IonInputPasswordToggle, IonButton, IonSpinner, IonText],
  styleUrl: './auth-page.scss',
  template: `
    <ion-content class="ion-padding">
      <main class="auth">
        <img class="logo" src="icons/icon-192.png" alt="" width="72" height="72" />
        <h1>Meu Cofrinho</h1>
        <p class="subtitle">Entre para acompanhar suas faturas.</p>

        <form [formGroup]="form" (ngSubmit)="submit()">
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
            autocomplete="current-password"
            errorText="Informe a senha."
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
              Entrar
            }
          </ion-button>
        </form>

        <p class="switch">Ainda não tem conta? <a routerLink="/cadastro">Criar conta</a></p>
      </main>
    </ion-content>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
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
      await this.auth.login(this.form.getRawValue());
      // returnUrl vem do authGuard: volta para a tela que a pessoa tentou abrir.
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/inicio';
      await this.router.navigateByUrl(returnUrl, { replaceUrl: true });
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
