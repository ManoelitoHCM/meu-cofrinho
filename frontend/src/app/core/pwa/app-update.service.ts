import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { ToastController } from '@ionic/angular';
import { filter } from 'rxjs';

/**
 * Avisa quando há uma versão nova do app. O service worker baixa a versão nova em segundo plano,
 * mas a tela aberta continua na antiga até recarregar: o toast pergunta se a pessoa quer atualizar agora.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly toasts = inject(ToastController);

  watch(): void {
    // Em desenvolvimento (ng serve) o service worker fica desligado.
    if (!this.updates.isEnabled) {
      return;
    }
    this.updates.versionUpdates
      .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
      .subscribe(() => void this.offerReload());

    // Cache corrompido (raro): a única saída é recarregar do servidor.
    this.updates.unrecoverable.subscribe(() => document.location.reload());
  }

  private async offerReload(): Promise<void> {
    const toast = await this.toasts.create({
      message: 'Nova versão do Cabe no Cartão disponível.',
      position: 'bottom',
      buttons: [{ text: 'Atualizar', role: 'reload' }, { text: 'Depois', role: 'cancel' }],
    });
    await toast.present();
    const { role } = await toast.onDidDismiss();
    if (role === 'reload') {
      document.location.reload();
    }
  }
}
