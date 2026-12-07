import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { Api } from '../api/generated/api';
import { accountDelete, authLogin, authLogout, authRefresh, authRegister, userMe } from '../api/generated/functions';
import { LoginRequest, RegisterRequest, TokenResponse, UserResponse } from '../api/generated/models';
import { TokenStorage } from './token-storage';

/**
 * Dono da sessão: guarda os tokens, sabe quem está logado e renova a sessão quando o access token vence.
 *
 * - access token: só em memória. Some ao fechar o app, e tudo bem: o refresh token traz um novo.
 * - refresh token: no TokenStorage, para a sessão sobreviver a fechar e abrir o app.
 * - user: signal, para as telas reagirem a login e logout sem assinar nada.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(Api);
  private readonly storage = inject(TokenStorage);
  private readonly router = inject(Router);

  private readonly currentUser = signal<UserResponse | null>(null);
  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  private accessToken: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async login(credentials: LoginRequest): Promise<void> {
    await this.startSession(await this.api.invoke(authLogin, { body: credentials }));
  }

  async register(data: RegisterRequest): Promise<void> {
    await this.startSession(await this.api.invoke(authRegister, { body: data }));
  }

  /** Avisa a API para revogar o refresh token; mesmo se ela não responder, a sessão local é encerrada. */
  async logout(): Promise<void> {
    const refreshToken = await this.storage.getRefreshToken();
    if (refreshToken) {
      await this.api.invoke(authLogout, { body: { refreshToken } }).catch(() => undefined);
    }
    await this.clearSession();
    await this.router.navigateByUrl('/login');
  }

  /**
   * Exclui a conta e todos os dados (a API pede a senha de novo). Se a API recusar (senha errada),
   * lança o erro e a sessão continua; se aceitar, encerra a sessão aqui e volta para o login.
   */
  async deleteAccount(password: string): Promise<void> {
    await this.api.invoke(accountDelete, { body: { password } });
    await this.clearSession();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  /** Depois de trocar nome ou e-mail: as telas que mostram a pessoa (Mais, Início) se atualizam sozinhas. */
  updateUser(user: UserResponse): void {
    this.currentUser.set(user);
  }

  /** Roda antes da primeira tela (provideAppInitializer). Nunca lança: no pior caso, cai no login. */
  async restoreSession(): Promise<void> {
    if (await this.storage.getRefreshToken()) {
      await this.refresh();
    }
  }

  /**
   * Troca o refresh token por um par novo. Se várias requisições tomarem 401 ao mesmo tempo,
   * todas esperam a mesma renovação: a API gira o refresh token a cada uso e trata reuso como roubo,
   * então duas renovações em paralelo derrubariam a sessão.
   * Se a API recusar o refresh token, a sessão local é encerrada (isAuthenticated vira false).
   */
  refresh(): Promise<boolean> {
    this.refreshInFlight ??= this.renewTokens().finally(() => (this.refreshInFlight = null));
    return this.refreshInFlight;
  }

  private async renewTokens(): Promise<boolean> {
    const refreshToken = await this.storage.getRefreshToken();
    if (!refreshToken) {
      return false;
    }
    try {
      await this.startSession(await this.api.invoke(authRefresh, { body: { refreshToken } }));
      return true;
    } catch (error) {
      // Sem rede (status 0) ou com muitas renovações seguidas (429, D-177), o token ainda vale:
      // guarda para tentar de novo depois.
      if (!(error instanceof HttpErrorResponse) || (error.status !== 0 && error.status !== 429)) {
        await this.clearSession();
      }
      return false;
    }
  }

  private async startSession(tokens: TokenResponse): Promise<void> {
    this.accessToken = tokens.accessToken;
    await this.storage.setRefreshToken(tokens.refreshToken);
    this.currentUser.set(await this.api.invoke(userMe));
  }

  private async clearSession(): Promise<void> {
    this.accessToken = null;
    this.currentUser.set(null);
    await this.storage.clear();
  }
}
