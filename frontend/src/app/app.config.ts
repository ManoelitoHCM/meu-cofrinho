import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { PreloadAllModules, RouteReuseStrategy, provideRouter, withPreloading } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { provideApiConfiguration } from './core/api/generated/api-configuration';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { LocalTokenStorage, TokenStorage } from './core/auth/token-storage';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Mantém as abas vivas ao trocar de aba, como num app nativo.
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withInterceptors([authInterceptor])),
    // URL da API para o cliente gerado (npm run api:update).
    provideApiConfiguration(environment.apiUrl),
    // Web: localStorage. No celular (etapa 18) só esta linha muda.
    { provide: TokenStorage, useClass: LocalTokenStorage },
    // Antes da primeira tela: se há refresh token salvo, reabre a sessão (o guard já decide certo).
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
