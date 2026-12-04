import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Platform } from '@ionic/angular';

/**
 * Para onde o botão voltar leva quando não há tela anterior na pilha do Ionic.
 * null = sair (minimizar o app), como faz o Android na tela inicial de qualquer app.
 */
export function backTarget(url: string): string | null {
  const path = url.split(/[?#]/)[0];
  if (path === '/inicio' || path === '/login') {
    return null;
  }
  if (path === '/cadastro') {
    return '/login';
  }
  // Outras abas, ou uma tela interna aberta direto (sem histórico): volta ao Início.
  return '/inicio';
}

/**
 * Botão voltar do Android. O Ionic já cuida de fechar modal, alerta e menu (prioridade 100)
 * e de voltar na pilha de telas (prioridade 0). Aqui fica só o que sobra (prioridade -1):
 * quando não há para onde voltar.
 */
@Injectable({ providedIn: 'root' })
export class BackButtonService {
  private readonly platform = inject(Platform);
  private readonly router = inject(Router);

  watch(): void {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    this.platform.backButton.subscribeWithPriority(-1, () => {
      const target = backTarget(this.router.url);
      if (target) {
        void this.router.navigateByUrl(target);
      } else {
        void App.minimizeApp();
      }
    });
  }
}
