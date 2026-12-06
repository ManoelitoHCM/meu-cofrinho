import { Component, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonSkeletonText,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { copyOutline } from 'ionicons/icons';

import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { QrCodeComponent } from '../../core/ui/qr-code.component';
import { AccountService } from './account.service';

/** "JBSWY3DPEHPK3PXP" vira "JBSW Y3DP EHPK 3PXP": mais fácil de digitar no app autenticador. */
export function groupSecret(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? '';
}

/**
 * Ativação da verificação em duas etapas, em dois passos:
 * 1. A pessoa cadastra a chave no app autenticador (QR code, link ou digitando) e confirma com um código.
 * 2. A tela mostra os códigos de recuperação, uma única vez.
 * Fecha com role 'saved' quando o MFA foi ligado; 'cancel' se a pessoa desistiu antes.
 */
@Component({
  selector: 'app-mfa-setup-modal',
  imports: [
    ReactiveFormsModule,
    QrCodeComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonIcon,
    IonSkeletonText,
    IonSpinner,
    IonText,
  ],
  styles: `
    .steps {
      max-width: 420px;
      margin: 0 auto;
    }
    h2 {
      margin: 20px 0 6px;
      font-size: 1rem;
      font-weight: 700;
    }
    p {
      margin: 0 0 12px;
      color: var(--ion-color-medium);
    }
    .qr-placeholder {
      width: 220px;
      height: 220px;
      margin: 24px auto;
    }
    app-qr-code {
      width: 220px;
      margin: 8px auto 12px;
    }
    .secret {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--app-border);
      background: var(--app-surface);
      font-family: ui-monospace, monospace;
      font-size: 0.95rem;
      word-break: break-all;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .codes {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 16px;
      margin: 0 0 12px;
      padding: 14px;
      border-radius: 10px;
      border: 1px solid var(--app-border);
      background: var(--app-surface);
      font-family: ui-monospace, monospace;
      list-style: none;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          @if (!recoveryCodes()) {
            <ion-button (click)="close()">Cancelar</ion-button>
          }
        </ion-buttons>
        <ion-title>Duas etapas</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="steps">
        @if (recoveryCodes(); as codes) {
          <h2>Pronto! Guarde seus códigos de recuperação</h2>
          <p>
            Se perder o celular, cada código abaixo entra na conta uma única vez, no lugar do código do app.
            Guarde num lugar seguro (gerenciador de senhas, papel). Eles não aparecem de novo.
          </p>
          <ul class="codes" aria-label="Códigos de recuperação">
            @for (code of codes; track code) {
              <li>{{ code }}</li>
            }
          </ul>
          <ion-button expand="block" fill="outline" (click)="copy(codes.join('\\n'), 'Códigos copiados.')">
            <ion-icon slot="start" name="copy-outline" aria-hidden="true" />
            Copiar códigos
          </ion-button>
          <ion-button expand="block" (click)="close()">Já guardei os códigos</ion-button>
        } @else if (setup.isLoading()) {
          <ion-skeleton-text class="qr-placeholder" [animated]="true" />
        } @else if (setup.error()) {
          <ion-text color="danger"><p role="alert">{{ errorMessage(setup.error()) }}</p></ion-text>
          <ion-button fill="outline" (click)="setup.reload()">Tentar de novo</ion-button>
        } @else if (setup.value(); as key) {
          <h2>1. Cadastre a chave no app autenticador</h2>
          <p>Use Google Authenticator, Microsoft Authenticator ou outro de sua preferência.</p>
          <app-qr-code [value]="key.otpauthUri" label="QR code da chave do Meu Cofrinho" />
          <ion-button expand="block" fill="outline" [href]="key.otpauthUri">Abrir no app autenticador</ion-button>
          <p>Ou digite a chave:</p>
          <div class="secret">
            <span>{{ group(key.secret) }}</span>
            <ion-button fill="clear" size="small" (click)="copy(key.secret, 'Chave copiada.')" aria-label="Copiar chave">
              <ion-icon slot="icon-only" name="copy-outline" />
            </ion-button>
          </div>

          <h2>2. Digite o código que o app mostra</h2>
          <!-- [formGroup] liga o (ngSubmit); sem ele, o navegador faria o envio nativo e recarregaria a página. -->
          <form [formGroup]="form" (ngSubmit)="enable()">
            <ion-input
              formControlName="code"
              label="Código de 6 dígitos"
              labelPlacement="stacked"
              fill="outline"
              inputmode="numeric"
              autocomplete="one-time-code"
              [maxlength]="6"
              errorText="Digite os 6 dígitos."
            />
            @if (error(); as message) {
              <ion-text color="danger"><p role="alert">{{ message }}</p></ion-text>
            }
            <ion-button type="submit" expand="block" [disabled]="submitting()">
              @if (submitting()) {
                <ion-spinner name="crescent" />
              } @else {
                Ativar
              }
            </ion-button>
          </form>
        }
      </div>
    </ion-content>
  `,
})
export class MfaSetupModal {
  private readonly modalController = inject(ModalController);
  private readonly accounts = inject(AccountService);
  private readonly feedback = inject(FeedbackService);

  protected readonly setup = resource({ loader: () => this.accounts.mfaSetup() });
  protected readonly form = inject(NonNullableFormBuilder).group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });
  protected readonly recoveryCodes = signal<string[] | null>(null);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly group = groupSecret;
  protected readonly errorMessage = problemMessage;

  constructor() {
    addIcons({ copyOutline });
  }

  async enable(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      const result = await this.accounts.mfaEnable(this.form.controls.code.value.trim());
      this.recoveryCodes.set(result.recoveryCodes);
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  protected async copy(text: string, message: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      await this.feedback.success(message);
    } catch {
      await this.feedback.warn('Não foi possível copiar. Selecione o texto e copie à mão.');
    }
  }

  protected close(): Promise<boolean> {
    return this.modalController.dismiss(null, this.recoveryCodes() ? 'saved' : 'cancel');
  }
}
