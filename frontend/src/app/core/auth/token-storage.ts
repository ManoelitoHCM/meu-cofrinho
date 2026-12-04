import { Injectable } from '@angular/core';

/**
 * Onde o refresh token fica guardado entre uma abertura do app e outra.
 * A interface é assíncrona de propósito: no celular entra o armazenamento seguro do sistema
 * (SecureTokenStorage, em core/native), que só tem API assíncrona, e quem usa esta classe não muda.
 * Qual implementação vale é decidido no app.config.ts.
 * O access token nunca passa por aqui: ele vive só na memória (AuthService).
 */
export abstract class TokenStorage {
  abstract getRefreshToken(): Promise<string | null>;
  abstract setRefreshToken(token: string): Promise<void>;
  abstract clear(): Promise<void>;
}

/** Chave do refresh token, a mesma no localStorage e no armazenamento seguro. */
export const REFRESH_TOKEN_KEY = 'meu-cofrinho.refresh-token';

/** Versão web: localStorage. Qualquer script da página consegue ler, por isso o access token fica fora. */
@Injectable()
export class LocalTokenStorage extends TokenStorage {
  async getRefreshToken(): Promise<string | null> {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  async setRefreshToken(token: string): Promise<void> {
    localStorage.setItem(REFRESH_TOKEN_KEY, token);
  }

  async clear(): Promise<void> {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}
