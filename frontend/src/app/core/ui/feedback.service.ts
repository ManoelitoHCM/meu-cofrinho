import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';

import { problemMessage } from '../api/problem-message';

export interface ConfirmOptions {
  header: string;
  message: string;
  confirmText: string;
  /** Pinta o botão de vermelho: apagar, sair sem salvar. */
  destructive?: boolean;
}

/** Avisos rápidos (toast) e confirmações (alert) com a mesma cara em todas as telas. */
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

  private async toast(message: string, color: 'success' | 'danger', duration: number): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration, position: 'top' });
    await toast.present();
  }
}
