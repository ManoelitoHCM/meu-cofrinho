import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudOfflineOutline } from 'ionicons/icons';

/**
 * Mostra um aviso fixo enquanto o aparelho está sem internet. Os dados vêm sempre da API
 * (nada de API fica guardado no aparelho), então sem rede as telas não conseguem carregar.
 */
@Injectable({ providedIn: 'root' })
export class ConnectionService {
  private readonly toasts = inject(ToastController);
  // Guarda a promessa (e não o toast) para que dois eventos "offline" seguidos
  // não criem dois avisos enquanto o primeiro ainda está sendo montado.
  private offlineToast: Promise<HTMLIonToastElement> | null = null;

  constructor() {
    addIcons({ cloudOfflineOutline });
  }

  watch(): void {
    window.addEventListener('offline', () => void this.showOffline());
    window.addEventListener('online', () => void this.hideOffline());
    if (!navigator.onLine) {
      void this.showOffline();
    }
  }

  private async showOffline(): Promise<void> {
    if (this.offlineToast) {
      return;
    }
    this.offlineToast = this.toasts.create({
      message: 'Sem internet. Os dados aparecem de novo quando a conexão voltar.',
      position: 'top',
      color: 'warning',
      icon: 'cloud-offline-outline',
    });
    await (await this.offlineToast).present();
  }

  private async hideOffline(): Promise<void> {
    const pending = this.offlineToast;
    this.offlineToast = null;
    await (await pending)?.dismiss();
  }
}
