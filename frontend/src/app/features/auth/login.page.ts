import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSpinner, IonText } from '@ionic/angular';

import { PasswordToggleComponent } from '../../core/ui/password-toggle.component';
import { ApiWakeUp } from '../../core/api/api-wake-up';
import { LoginRequest } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { isMfaRequired } from '../../core/auth/mfa-required';

/** Monta o pedido de login. O código só vai no segundo passo, de quem tem verificação em duas etapas. */
export function toLoginRequest(form: { email: string; password: string; code: string }, withCode: boolean): LoginRequest {
  const request: LoginRequest = { email: form.email.trim(), password: form.password };
  return withCode ? { ...request, code: form.code.trim() } : request;
}

/**
 * Login em até dois passos. Primeiro e-mail e senha; se a conta tiver verificação em duas etapas,
 * a API responde que falta o código, e a tela troca para o campo do código (e-mail e senha ficam guardados).
 */
@Component({
  selector: 'app-login',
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
  styles: `
    .step {
      margin: 0;
      color: var(--ion-color-medium);
      font-size: 0.9rem;
    }
    .link {
      align-self: center;
      text-decoration: none;
      padding: 0;
      background: none;
      color: var(--ion-color-primary);
      font: inherit;
      font-weight: 600;
    }
  `,
  template: `
    <ion-content class="ion-padding">
      <main class="auth">
        <img class="logo" src="icons/icon-192.png" alt="" width="72" height="72" />
        <h1>Cabe no Cartão</h1>
        <p class="subtitle">Entre para acompanhar suas faturas.</p>

        <form [formGroup]="form" (ngSubmit)="submit()">
          @if (!needsCode()) {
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
              <app-password-toggle slot="end" />
            </ion-input>
          } @else {
            <p class="step">
              Sua conta tem verificação em duas etapas. Abra o app autenticador e digite o código de
              <strong>{{ form.controls.email.value }}</strong>.
            </p>
            <ion-input
              formControlName="code"
              label="Código de verificação"
              labelPlacement="stacked"
              fill="outline"
              autocomplete="one-time-code"
              [maxlength]="20"
              helperText="6 dígitos do app, ou um código de recuperação."
              errorText="Informe o código."
            />
          }

          @if (error(); as message) {
            <ion-text color="danger"
              ><p role="alert">{{ message }}</p></ion-text
            >
          }

          <ion-button type="submit" expand="block" [disabled]="submitting()">
            @if (submitting()) {
              <ion-spinner name="crescent" />
            } @else if (needsCode()) {
              Confirmar
            } @else {
              Entrar
            }
          </ion-button>

          @if (needsCode()) {
            <button type="button" class="link" (click)="backToPassword()">Voltar</button>
          } @else {
            <a class="link" routerLink="/recuperar-senha">Esqueci minha senha</a>
          }
        </form>

        <p class="switch">Ainda não tem conta? <a routerLink="/cadastro">Criar conta</a></p>
        <!-- As páginas públicas (D-212 a D-214): o login é a página mais visitada, e o link ajuda a busca a achá-las -->
        <ul class="tool-links" aria-label="Ferramentas grátis">
          <li><a routerLink="/melhor-dia-de-compra">Qual o melhor dia para comprar no cartão?</a></li>
          <li><a routerLink="/simulador-de-compra-parcelada">Simule uma compra parcelada</a></li>
          <li><a routerLink="/como-controlar-compras-parceladas">Como controlar as compras parceladas</a></li>
        </ul>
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
    code: [''],
  });
  protected readonly needsCode = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // A API pode estar dormindo: acorda enquanto a pessoa digita (D-182).
    inject(ApiWakeUp).wake();
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      await this.auth.login(toLoginRequest(this.form.getRawValue(), this.needsCode()));
      // returnUrl vem do authGuard: volta para a tela que a pessoa tentou abrir.
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/inicio';
      await this.router.navigateByUrl(returnUrl, { replaceUrl: true });
    } catch (error) {
      if (isMfaRequired(error)) {
        this.askForCode();
      } else {
        this.error.set(problemMessage(error));
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected backToPassword(): void {
    this.needsCode.set(false);
    this.error.set(null);
    this.form.controls.code.reset();
    this.form.controls.code.clearValidators();
    this.form.controls.code.updateValueAndValidity();
  }

  private askForCode(): void {
    this.needsCode.set(true);
    this.form.controls.code.setValidators(Validators.required);
    this.form.controls.code.updateValueAndValidity();
  }
}
