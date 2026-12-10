import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  PreloadAllModules,
  RouteReuseStrategy,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { provideApiConfiguration } from './core/api/generated/api-configuration';
import { timeoutInterceptor } from './core/api/timeout.interceptor';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { LocalTokenStorage, TokenStorage } from './core/auth/token-storage';
import { BackButtonService } from './core/native/back-button';
import { SecureTokenStorage } from './core/native/secure-token-storage';
import { AppUpdateService } from './core/pwa/app-update.service';
import { ConnectionService } from './core/pwa/connection.service';
import { PageTitleStrategy } from './core/ui/page-title.strategy';
import { ThemeService } from './core/ui/theme.service';

// Datas e números no formato brasileiro (R$ 1.234,56) em todos os pipes.
registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Mantém as abas vivas ao trocar de aba, como num app nativo.
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // useSetInputAPI: os componentProps de modais chegam nos input() (signals) do componente.
    provideIonicAngular({ useSetInputAPI: true }),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
    // withComponentInputBinding: parâmetros da rota (:cardId) chegam direto nos input() da tela.
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    // Título da aba por tela: "Compras · Cabe no Cartão" (title de cada rota em app.routes.ts).
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    provideHttpClient(withInterceptors([timeoutInterceptor, authInterceptor])),
    // URL da API para o cliente gerado (npm run api:update).
    provideApiConfiguration(environment.apiUrl),
    // Onde fica o refresh token: no celular, cifrado com chave do Android Keystore; na web, localStorage.
    { provide: TokenStorage, useClass: Capacitor.isNativePlatform() ? SecureTokenStorage : LocalTokenStorage },
    // Cor escolhida pela pessoa (Perfil › Cor do app), antes da primeira tela para não piscar a cor padrão.
    provideAppInitializer(() => inject(ThemeService).restore()),
    // Antes da primeira tela: se há refresh token salvo, reabre a sessão (o guard já decide certo).
    provideAppInitializer(() => inject(AuthService).restoreSession()),
    // PWA: o service worker guarda os arquivos do app para abrir rápido e sem internet.
    // Desligado no ng serve e no app nativo (lá os arquivos já estão no aparelho e quem atualiza é a loja).
    // Registra 30 s depois de o app estabilizar, para não disputar a rede na abertura.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !Capacitor.isNativePlatform(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(() => {
      inject(AppUpdateService).watch();
      inject(ConnectionService).watch();
      inject(BackButtonService).watch();
    }),
  ],
};
