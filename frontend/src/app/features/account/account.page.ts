import { Component, inject, resource } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmark, shieldOutline, trashOutline, warningOutline } from 'ionicons/icons';

import { MfaSetupResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { FeedbackService } from '../../core/ui/feedback.service';
import { AccountService } from './account.service';
import { MfaSetupModal } from './mfa-setup.modal';

/** Com poucos códigos de recuperação sobrando, a tela sugere gerar novos. */
export const LOW_RECOVERY_CODES = 2;

/** Mais › Conta e segurança: verificação em duas etapas e exclusão da conta. */
@Component({
  selector: 'app-account',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonIcon,
    IonNote,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .explain {
      white-space: normal;
    }
    .skeleton {
      width: 70%;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/mais" text="Mais" />
        </ion-buttons>
        <ion-title>Conta e segurança</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-list inset>
        <ion-list-header>
          <ion-label>Verificação em duas etapas</ion-label>
        </ion-list-header>

        @if (mfa.isLoading() && !mfa.hasValue()) {
          <ion-item><ion-skeleton-text class="skeleton" [animated]="true" /></ion-item>
        } @else if (mfa.error()) {
          <ion-item lines="none">
            <ion-label class="explain">
              <ion-text color="danger"><p>{{ errorMessage(mfa.error()) }}</p></ion-text>
            </ion-label>
            <ion-button slot="end" fill="outline" (click)="mfa.reload()">Tentar de novo</ion-button>
          </ion-item>
        } @else if (mfa.value(); as status) {
          @if (status.enabled) {
            <ion-item>
              <ion-icon slot="start" name="shield-checkmark" color="success" aria-hidden="true" />
              <ion-label class="explain">
                <h2>Ativada</h2>
                <p>O login pede o código do app autenticador.</p>
              </ion-label>
            </ion-item>
            <ion-item>
              @if (status.recoveryCodesLeft <= lowRecoveryCodes) {
                <ion-icon slot="start" name="warning-outline" color="warning" aria-hidden="true" />
              }
              <ion-label class="explain">
                <p>Códigos de recuperação restantes: {{ status.recoveryCodesLeft }}.</p>
                @if (status.recoveryCodesLeft <= lowRecoveryCodes) {
                  <p>Estão acabando: desative e ative de novo para gerar outros.</p>
                }
              </ion-label>
            </ion-item>
            <ion-item button detail="false" (click)="disableMfa()">
              <ion-label color="danger">Desativar</ion-label>
            </ion-item>
          } @else {
            <ion-item>
              <ion-icon slot="start" name="shield-outline" color="medium" aria-hidden="true" />
              <ion-label class="explain">
                <h2>Desativada</h2>
                <p>
                  Além da senha, o login passa a pedir um código do app autenticador do celular. Se alguém descobrir
                  sua senha, ainda assim não entra.
                </p>
              </ion-label>
            </ion-item>
            <ion-item button detail="false" (click)="enableMfa()">
              <ion-label color="primary">Ativar</ion-label>
            </ion-item>
          }
        }
      </ion-list>

      <ion-list inset>
        <ion-list-header>
          <ion-label>Excluir conta</ion-label>
        </ion-list-header>
        <ion-item>
          <ion-label class="explain">
            <p>Apaga para sempre a sua conta e todos os dados: cartões, compras, contas fixas e categorias.</p>
          </ion-label>
        </ion-item>
        <ion-item button detail="false" (click)="deleteAccount()">
          <ion-icon slot="start" name="trash-outline" color="danger" aria-hidden="true" />
          <ion-label color="danger">Excluir minha conta</ion-label>
        </ion-item>
      </ion-list>

      <ion-note class="ion-padding-horizontal">
        <small>Para ações sem volta, pedimos a senha de novo.</small>
      </ion-note>
    </ion-content>
  `,
})
export class AccountPage {
  private readonly accounts = inject(AccountService);
  private readonly auth = inject(AuthService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly mfa = resource({ loader: () => this.accounts.mfaStatus() });
  protected readonly lowRecoveryCodes = LOW_RECOVERY_CODES;
  protected readonly errorMessage = problemMessage;

  constructor() {
    addIcons({ shieldCheckmark, shieldOutline, trashOutline, warningOutline });
  }

  /** Pede a senha antes de gerar a chave: sem ela, quem pegou a sessão não liga o MFA (D-173). */
  protected async enableMfa(): Promise<void> {
    const password = await this.feedback.askPassword({
      header: 'Ativar duas etapas?',
      message: 'Digite sua senha para começar. Ao ativar, os outros aparelhos saem da conta.',
      confirmText: 'Continuar',
    });
    if (!password) {
      return;
    }
    let setupKey: MfaSetupResponse;
    try {
      setupKey = await this.accounts.mfaSetup(password);
    } catch (error) {
      await this.feedback.error(error);
      return;
    }
    const modal = await this.modals.create({ component: MfaSetupModal, componentProps: { setupKey } });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved') {
      await this.feedback.success('Verificação em duas etapas ativada.');
      this.mfa.reload();
    }
  }

  protected async disableMfa(): Promise<void> {
    const password = await this.feedback.askPassword({
      header: 'Desativar duas etapas?',
      message: 'O login volta a pedir só e-mail e senha, e os outros aparelhos saem da conta. Digite sua senha para confirmar.',
      confirmText: 'Desativar',
      destructive: true,
    });
    if (!password) {
      return;
    }
    try {
      await this.accounts.mfaDisable(password);
      await this.feedback.success('Verificação em duas etapas desativada.');
      this.mfa.reload();
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  protected async deleteAccount(): Promise<void> {
    const password = await this.feedback.askPassword({
      header: 'Excluir a conta?',
      message: 'Todos os seus dados serão apagados e não dá para desfazer. Digite sua senha para confirmar.',
      confirmText: 'Excluir',
      destructive: true,
    });
    if (!password) {
      return;
    }
    try {
      await this.auth.deleteAccount(password);
      await this.feedback.success('Conta excluída. Obrigado por usar o Meu Cofrinho.');
    } catch (error) {
      await this.feedback.error(error);
    }
  }
}
