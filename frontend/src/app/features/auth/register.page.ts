import { Component, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonChip,
  IonContent,
  IonIcon,
  IonInput,
  IonLabel,
  IonSpinner,
  IonText,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark } from 'ionicons/icons';

import { PasswordToggleComponent } from '../../core/ui/password-toggle.component';
import { DefaultCategoryResponse, RegisterRequest } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { maxUtf8Bytes } from '../../core/ui/validators';
import { CategoryService } from '../categories/category.service';

type DefaultCategoryKey = DefaultCategoryResponse['key'];

/** Marca a chave se estava desmarcada e vice-versa. Devolve um Set novo (o signal só avisa com referência nova). */
export function toggled<T>(current: ReadonlySet<T>, key: T): ReadonlySet<T> {
  const next = new Set(current);
  if (!next.delete(key)) {
    next.add(key);
  }
  return next;
}

/** Junta o formulário e as categorias marcadas, na ordem do catálogo. */
export function toRegisterRequest(
  form: { name: string; email: string; password: string },
  chosen: ReadonlySet<DefaultCategoryKey>,
  catalog: readonly DefaultCategoryResponse[],
): RegisterRequest {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    password: form.password,
    categories: catalog.map((option) => option.key).filter((key) => chosen.has(key)),
  };
}

/** As regras dos campos espelham o RegisterRequest da API, para o erro aparecer antes do envio. */
@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonContent,
    IonInput,
    PasswordToggleComponent,
    IonButton,
    IonChip,
    IonIcon,
    IonLabel,
    IonSpinner,
    IonText,
  ],
  styleUrl: './auth-page.scss',
  styles: `
    .categories h2 {
      margin: 8px 0 2px;
      font-size: 1rem;
      font-weight: 600;
    }
    .categories p {
      margin: 0 0 8px;
      font-size: 0.85rem;
      color: var(--ion-color-medium);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      margin-inline: -4px;
    }
    ion-chip {
      --background: transparent;
      border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.15);
    }
    ion-chip.selected {
      --background: rgba(var(--ion-color-primary-rgb), 0.12);
      --color: var(--ion-color-primary);
      border-color: var(--ion-color-primary);
      font-weight: 600;
    }
    ion-chip.selected ion-icon {
      color: var(--ion-color-primary);
    }
    ion-chip:focus-visible {
      outline: 2px solid var(--ion-color-primary);
      outline-offset: 2px;
    }
    .dot {
      width: 10px;
      height: 10px;
      margin-inline-end: 6px;
      border-radius: 50%;
      background: var(--dot);
    }
    .consent {
      margin: 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    .consent a {
      color: var(--ion-color-primary);
    }
    .actions {
      display: flex;
      gap: 16px;
      margin-top: 4px;
      font-size: 0.85rem;
    }
    .actions button {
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
            errorText="A senha precisa ter de 8 a 72 caracteres (acentos e emojis contam mais)."
          >
            <app-password-toggle slot="end" />
          </ion-input>

          <!-- Se o catálogo não carregar, a seção some: categorias podem ser criadas depois em Perfil › Categorias. -->
          @if (suggestions.value(); as options) {
            <section class="categories" aria-labelledby="categories-title">
              <h2 id="categories-title">Quais categorias você quer usar?</h2>
              <p>Toque para marcar. Dá para mudar depois em Perfil › Categorias.</p>
              <div class="chips">
                @for (option of options; track option.key) {
                  <ion-chip
                    [class.selected]="chosen().has(option.key)"
                    [attr.aria-pressed]="chosen().has(option.key)"
                    role="button"
                    tabindex="0"
                    (click)="toggle(option.key)"
                    (keydown.enter)="toggle(option.key)"
                    (keydown.space)="$event.preventDefault(); toggle(option.key)"
                  >
                    @if (chosen().has(option.key)) {
                      <ion-icon name="checkmark" aria-hidden="true" />
                    } @else {
                      <span class="dot" [style.--dot]="option.color"></span>
                    }
                    <ion-label>{{ option.name }}</ion-label>
                  </ion-chip>
                }
              </div>
              <div class="actions">
                <button type="button" (click)="selectAll(options)">Marcar todas</button>
                @if (chosen().size > 0) {
                  <button type="button" (click)="clear()">Limpar ({{ chosen().size }})</button>
                }
              </div>
            </section>
          }

          @if (error(); as message) {
            <ion-text color="danger"><p role="alert">{{ message }}</p></ion-text>
          }

          <p class="consent">
            Ao criar a conta, você concorda com os <a routerLink="/termos">Termos de uso</a> e
            confirma que leu a <a routerLink="/privacidade">Política de privacidade</a>.
          </p>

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
  private readonly categories = inject(CategoryService);
  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), maxUtf8Bytes(72)]],
  });
  protected readonly suggestions = resource({ loader: () => this.categories.defaults() });
  /** Começa vazio: a pessoa escolhe o que faz sentido para ela. */
  protected readonly chosen = signal<ReadonlySet<DefaultCategoryKey>>(new Set());
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    addIcons({ checkmark });
  }

  protected toggle(key: DefaultCategoryKey): void {
    this.chosen.update((current) => toggled(current, key));
  }

  protected selectAll(options: DefaultCategoryResponse[]): void {
    this.chosen.set(new Set(options.map((option) => option.key)));
  }

  protected clear(): void {
    this.chosen.set(new Set());
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      const request = toRegisterRequest(this.form.getRawValue(), this.chosen(), this.suggestions.value() ?? []);
      await this.auth.register(request);
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
