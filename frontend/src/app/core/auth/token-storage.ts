import { Injectable } from '@angular/core';

/**
 * Onde o refresh token fica guardado entre uma abertura do app e outra.
 * A interface é assíncrona de propósito: no celular (etapa 18) entra um armazenamento seguro
 * do sistema, que só tem API assíncrona, e quem usa esta classe não muda.
 * Qual implementação vale é decidido no app.config.ts.
 * O access token nunca passa por aqui: ele vive só na memória (AuthService).
 */
export abstract class TokenStorage {
  abstract getRefreshToken(): Promise<string | null>;
  abstract setRefreshToken(token: string): Promise<void>;
  abstract clear(): Promise<void>;
}

/** Versão web: localStorage. Qualquer script da página consegue ler, por isso o access token fica fora. */
@Injectable()
export class LocalTokenStorage extends TokenStorage {
  private static readonly KEY = 'meu-cofrinho.refresh-token';

  async getRefreshToken(): Promise<string | null> {
    return localStorage.getItem(LocalTokenStorage.KEY);
  }

  async setRefreshToken(token: string): Promise<void> {
    localStorage.setItem(LocalTokenStorage.KEY, token);
  }

  async clear(): Promise<void> {
    localStorage.removeItem(LocalTokenStorage.KEY);
  }
}
