import { Component, Type, inject, resource, signal } from '@angular/core';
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
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  downloadOutline,
  keyOutline,
  mailOutline,
  personOutline,
  shieldCheckmark,
  shieldOutline,
  trashOutline,
  warningOutline,
} from 'ionicons/icons';

import { MfaSetupResponse, UserResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { saveFile } from '../../core/native/save-file';
import { today } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { AccountService } from './account.service';
import { EmailFormModal } from './email-form.modal';
import { MfaSetupModal } from './mfa-setup.modal';
import { NameFormModal } from './name-form.modal';
import { PasswordFormModal } from './password-form.modal';

/** Com poucos códigos de recuperação sobrando, a tela sugere gerar novos. */
export const LOW_RECOVERY_CODES = 2;

/** Perfil › Conta e segurança: nome, e-mail e senha, verificação em duas etapas, cópia dos dados e exclusão. */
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
    IonSpinner,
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
          <ion-back-button defaultHref="/inicio/perfil" text="Perfil" />
        </ion-buttons>
        <ion-title>Conta e segurança</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-list inset>
        <ion-list-header>
          <ion-label>Dados da conta</ion-label>
        </ion-list-header>
        @if (auth.user(); as user) {
          <ion-item button (click)="changeName(user)">
            <ion-icon slot="start" name="person-outline" color="medium" aria-hidden="true" />
            <ion-label>
              <p>Nome</p>
              <h2>{{ user.name }}</h2>
            </ion-label>
          </ion-item>
          <ion-item button (click)="changeEmail(user)">
            <ion-icon slot="start" name="mail-outline" color="medium" aria-hidden="true" />
            <ion-label>
              <p>E-mail</p>
              <h2>{{ user.email }}</h2>
            </ion-label>
          </ion-item>
        }
        <ion-item button (click)="changePassword()">
          <ion-icon slot="start" name="key-outline" color="medium" aria-hidden="true" />
          <ion-label>Trocar senha</ion-label>
        </ion-item>
      </ion-list>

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
          <ion-label>Seus dados</ion-label>
        </ion-list-header>
        <ion-item button detail="false" (click)="exportData()" [disabled]="exporting()">
          <ion-icon slot="start" name="download-outline" color="primary" aria-hidden="true" />
          <ion-label class="explain">
            Baixar meus dados
            <p>Um arquivo ZIP com planilhas de tudo o que você cadastrou.</p>
          </ion-label>
          @if (exporting()) {
            <ion-spinner slot="end" name="crescent" />
          }
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-list-header>
          <ion-label>Excluir conta</ion-label>
        </ion-list-header>
        <ion-item>
          <ion-label class="explain">
            <p>
              Apaga para sempre a sua conta e todos os dados: cartões, compras, contas fixas,
              categorias, planejamento, metas de viagem e o vínculo do casal. Se quiser guardar uma
              cópia, baixe seus dados antes.
            </p>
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
  protected readonly auth = inject(AuthService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly mfa = resource({ loader: () => this.accounts.mfaStatus() });
  protected readonly lowRecoveryCodes = LOW_RECOVERY_CODES;
  protected readonly errorMessage = problemMessage;
  protected readonly exporting = signal(false);

  constructor() {
    addIcons({
      downloadOutline,
      keyOutline,
      mailOutline,
      personOutline,
      shieldCheckmark,
      shieldOutline,
      trashOutline,
      warningOutline,
    });
  }

  protected changeName(user: UserResponse): Promise<void> {
    return this.openForm(NameFormModal, { currentName: user.name }, 'Nome alterado.');
  }

  protected changeEmail(user: UserResponse): Promise<void> {
    return this.openForm(
      EmailFormModal,
      { currentEmail: user.email },
      'E-mail alterado. Use o novo para entrar.',
    );
  }

  protected changePassword(): Promise<void> {
    return this.openForm(
      PasswordFormModal,
      {},
      'Senha alterada. Os outros aparelhos saíram da conta.',
    );
  }

  /** Cópia dos dados (LGPD, D-183). No Android, abre o compartilhar do sistema para salvar o arquivo. */
  protected exportData(): Promise<void> {
    return this.feedback.run(this.exporting, async () => {
      await saveFile(await this.accounts.exportData(), `cabe-no-cartao-dados-${today()}.zip`);
    });
  }

  /** Os formulários de nome e e-mail devolvem a pessoa atualizada; o de senha, nada. */
  private async openForm(
    component: Type<unknown>,
    componentProps: object,
    message: string,
  ): Promise<void> {
    const modal = await this.modals.create({ component, componentProps });
    await modal.present();
    const { data, role } = await modal.onDidDismiss<UserResponse | null>();
    if (role !== 'saved') {
      return;
    }
    if (data) {
      this.auth.updateUser(data);
    }
    await this.feedback.success(message);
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
      await this.feedback.success('Conta excluída. Obrigado por usar o Cabe no Cartão.');
    } catch (error) {
      await this.feedback.error(error);
    }
  }
}
