import { Injectable } from '@angular/core';

import { TokenStorage } from '../token-storage';

/** TokenStorage para testes: não toca no localStorage, então um teste não vaza estado para o outro. */
@Injectable()
export class InMemoryTokenStorage extends TokenStorage {
  token: string | null = null;

  async getRefreshToken(): Promise<string | null> {
    return this.token;
  }

  async setRefreshToken(token: string): Promise<void> {
    this.token = token;
  }

  async clear(): Promise<void> {
    this.token = null;
  }
}
