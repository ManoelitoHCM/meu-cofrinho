import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REFRESH_TOKEN_KEY } from '../auth/token-storage';
import { SecureTokenStorage } from './secure-token-storage';

// Simula o cofre nativo com um Map, imitando o plugin: get falha quando a chave não existe.
const vault = new Map<string, string>();
vi.mock('capacitor-secure-storage-plugin', () => ({
  SecureStoragePlugin: {
    get: vi.fn(async ({ key }: { key: string }) => {
      if (!vault.has(key)) {
        throw new Error('Item with given key does not exist');
      }
      return { value: vault.get(key)! };
    }),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      vault.set(key, value);
      return { value: true };
    }),
    remove: vi.fn(async ({ key }: { key: string }) => {
      if (!vault.delete(key)) {
        throw new Error('Item with given key does not exist');
      }
      return { value: true };
    }),
  },
}));

describe('SecureTokenStorage', () => {
  let storage: SecureTokenStorage;

  beforeEach(() => {
    vault.clear();
    localStorage.clear();
    storage = new SecureTokenStorage();
  });

  afterEach(() => vi.clearAllMocks());

  it('devolve null quando não há token', async () => {
    expect(await storage.getRefreshToken()).toBeNull();
  });

  it('guarda e lê o token no cofre, sem tocar no localStorage', async () => {
    await storage.setRefreshToken('abc');

    expect(await storage.getRefreshToken()).toBe('abc');
    expect(SecureStoragePlugin.set).toHaveBeenCalledWith({ key: REFRESH_TOKEN_KEY, value: 'abc' });
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('move o token antigo do localStorage para o cofre', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'antigo');

    expect(await storage.getRefreshToken()).toBe('antigo');
    expect(vault.get(REFRESH_TOKEN_KEY)).toBe('antigo');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('clear apaga o token, e não falha se já não havia nenhum', async () => {
    await storage.setRefreshToken('abc');
    await storage.clear();
    await storage.clear();

    expect(await storage.getRefreshToken()).toBeNull();
  });
});
