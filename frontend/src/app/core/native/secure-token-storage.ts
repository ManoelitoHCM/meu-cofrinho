import { Injectable } from '@angular/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

import { REFRESH_TOKEN_KEY, TokenStorage } from '../auth/token-storage';

/**
 * Versão do celular: o refresh token vai cifrado para o armazenamento privado do app, com uma
 * chave que fica no Android Keystore (o cofre de chaves do sistema; a chave não sai de lá).
 * Outro app, um backup ou alguém lendo os arquivos do aparelho só encontra o texto cifrado.
 */
@Injectable()
export class SecureTokenStorage extends TokenStorage {
  async getRefreshToken(): Promise<string | null> {
    const token = await this.read();
    if (token !== null) {
      return token;
    }
    return this.migrateFromLocalStorage();
  }

  async setRefreshToken(token: string): Promise<void> {
    await SecureStoragePlugin.set({ key: REFRESH_TOKEN_KEY, value: token });
  }

  async clear(): Promise<void> {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    try {
      await SecureStoragePlugin.remove({ key: REFRESH_TOKEN_KEY });
    } catch {
      // Não havia token salvo: nada a apagar.
    }
  }

  /** O plugin falha (em vez de devolver vazio) quando a chave não existe. */
  private async read(): Promise<string | null> {
    try {
      const { value } = await SecureStoragePlugin.get({ key: REFRESH_TOKEN_KEY });
      return value || null;
    } catch {
      return null;
    }
  }

  /**
   * Versões anteriores do app guardavam o token no localStorage. Na primeira abertura depois de
   * atualizar, move o token para o cofre e apaga a cópia antiga; assim ninguém precisa entrar de novo.
   */
  private async migrateFromLocalStorage(): Promise<string | null> {
    const legacy = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (legacy === null) {
      return null;
    }
    await this.setRefreshToken(legacy);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    return legacy;
  }
}
