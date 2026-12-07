import { Injectable, WritableSignal, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';

import { problemMessage } from '../api/problem-message';

export interface ConfirmOptions {
  header: string;
  message: string;
  confirmText: string;
  /** Pinta o botão de vermelho: apagar, sair sem salvar. */
  destructive?: boolean;
}

/** Avisos rápidos (toast), confirmações (alert) e ações de tela com a mesma cara em todas as telas. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly toasts = inject(ToastController);
  private readonly alerts = inject(AlertController);

  async success(message: string): Promise<void> {
    await this.toast(message, 'success', 2500);
  }

  /** Mostra o detail do ProblemDetail que a API devolveu (já vem em português). */
  async error(error: unknown): Promise<void> {
    await this.toast(problemMessage(error), 'danger', 4000);
  }

  /**
   * Roda uma ação de tela (salvar, apagar): liga o `busy` enquanto ela corre, para a tela mostrar o
   * spinner e desabilitar o botão, e mostra o erro num toast se ela falhar. Nunca lança.
   */
  async run(busy: WritableSignal<boolean>, action: () => Promise<void>): Promise<void> {
    busy.set(true);
    try {
      await action();
    } catch (error) {
      await this.error(error);
    } finally {
      busy.set(false);
    }
  }

  /** Aviso de falha com texto próprio, quando o erro não veio da API. */
  async warn(message: string): Promise<void> {
    await this.toast(message, 'danger', 4000);
  }

  async confirm(options: ConfirmOptions): Promise<boolean> {
    const alert = await this.alerts.create({
      header: options.header,
      message: options.message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: options.confirmText,
          role: 'confirm',
          cssClass: options.destructive ? 'alert-button-danger' : undefined,
        },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  /**
   * Pede a senha de novo antes de uma ação sem volta (excluir a conta, desligar o MFA).
   * Devolve a senha digitada, ou null se a pessoa cancelou ou deixou em branco.
   */
  async askPassword(options: ConfirmOptions): Promise<string | null> {
    const alert = await this.alerts.create({
      header: options.header,
      message: options.message,
      inputs: [
        {
          name: 'password',
          type: 'password',
          placeholder: 'Sua senha',
          attributes: { autocomplete: 'current-password', 'aria-label': 'Sua senha' },
        },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: options.confirmText,
          role: 'confirm',
          cssClass: options.destructive ? 'alert-button-danger' : undefined,
        },
      ],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss<{ values?: { password?: string } }>();
    const password = data?.values?.password ?? '';
    return role === 'confirm' && password ? password : null;
  }

  private async toast(message: string, color: 'success' | 'danger', duration: number): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration, position: 'top' });
    await toast.present();
  }
}
