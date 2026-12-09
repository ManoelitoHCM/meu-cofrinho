import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular';

import { provideApiConfiguration } from '../api/generated/api-configuration';
import { AuthService } from './auth.service';
import { InMemoryTokenStorage } from './testing/in-memory-token-storage';
import { REFRESH_TOKEN_KEY, TokenStorage } from './token-storage';

const API = 'http://api.test';
const tokens = (n: number) => ({ accessToken: `access-${n}`, refreshToken: `refresh-${n}`, tokenType: 'Bearer', expiresIn: 900 });
const user = { id: 'u1', name: 'Ana', email: 'ana@email.com' };

/** As chamadas viram Promises encadeadas; isto deixa cada etapa assíncrona andar antes do próximo expectOne. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let storage: InMemoryTokenStorage;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // Rota vazia de login: logout e exclusão da conta navegam para ela.
        provideRouter([{ path: 'login', children: [] }]),
        provideApiConfiguration(API),
        { provide: TokenStorage, useClass: InMemoryTokenStorage },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(TokenStorage) as InMemoryTokenStorage;
  });

  afterEach(() => http.verify());

  it('should keep the access token in memory, the refresh token in storage and load the user on login', async () => {
    const login = auth.login({ email: 'ana@email.com', password: 'segredo123' });

    http.expectOne(`${API}/api/v1/auth/login`).flush(tokens(1));
    await settle();
    http.expectOne(`${API}/api/v1/users/me`).flush(user);
    await login;

    expect(auth.getAccessToken()).toBe('access-1');
    expect(storage.token).toBe('refresh-1');
    expect(auth.user()).toEqual(user);
    expect(auth.isAuthenticated()).toBe(true);
  });

  /** Sem o navigateRoot, as telas da pessoa anterior ficam na memória e aparecem para a próxima (D-232). */
  it('should destroy the open pages on logout', async () => {
    const navigateRoot = vi.spyOn(TestBed.inject(NavController), 'navigateRoot');
    storage.token = 'refresh-1';

    const logout = auth.logout();
    await settle();
    http.expectOne(`${API}/api/v1/auth/logout`).flush(null, { status: 204, statusText: 'No Content' });
    await logout;

    expect(navigateRoot).toHaveBeenCalledWith('/login', { replaceUrl: true });
    expect(storage.token).toBeNull();
  });

  it('should also end the session here when the person logs out in another tab', async () => {
    auth.updateUser(user);

    // Outra aba renovou a sessão: esta continua.
    window.dispatchEvent(new StorageEvent('storage', { key: REFRESH_TOKEN_KEY, newValue: 'refresh-2' }));
    await settle();
    expect(auth.isAuthenticated()).toBe(true);

    window.dispatchEvent(new StorageEvent('storage', { key: REFRESH_TOKEN_KEY, newValue: null }));
    await settle();
    expect(auth.isAuthenticated()).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('should update the logged user after a name or e-mail change', () => {
    auth.updateUser({ ...user, name: 'Ana Maria' });

    expect(auth.user()?.name).toBe('Ana Maria');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('should share a single refresh between concurrent callers', async () => {
    storage.token = 'refresh-1';

    const first = auth.refresh();
    const second = auth.refresh();
    await settle();

    // expectOne falha se houver duas chamadas: é o que garante uma renovação só.
    const request = http.expectOne(`${API}/api/v1/auth/refresh`);
    expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
    request.flush(tokens(2));
    await settle();
    http.expectOne(`${API}/api/v1/users/me`).flush(user);

    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(storage.token).toBe('refresh-2');
  });

  it('should end the session when the API rejects the refresh token', async () => {
    storage.token = 'revoked';

    const result = auth.refresh();
    await settle();
    http
      .expectOne(`${API}/api/v1/auth/refresh`)
      .flush({ detail: 'Refresh token inválido.' }, { status: 401, statusText: 'Unauthorized' });

    expect(await result).toBe(false);
    expect(storage.token).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('should keep the refresh token when the device is offline', async () => {
    storage.token = 'refresh-1';

    const result = auth.refresh();
    await settle();
    http.expectOne(`${API}/api/v1/auth/refresh`).error(new ProgressEvent('error'));

    expect(await result).toBe(false);
    expect(storage.token).toBe('refresh-1');
  });

  it('should keep the refresh token when the API limits renewals', async () => {
    storage.token = 'refresh-1';

    const result = auth.refresh();
    await settle();
    http
      .expectOne(`${API}/api/v1/auth/refresh`)
      .flush({ status: 429 }, { status: 429, statusText: 'Too Many Requests' });

    expect(await result).toBe(false);
    expect(storage.token).toBe('refresh-1');
  });

  it('should end the session after the account is deleted', async () => {
    const login = auth.login({ email: 'ana@email.com', password: 'segredo123' });
    http.expectOne(`${API}/api/v1/auth/login`).flush(tokens(1));
    await settle();
    http.expectOne(`${API}/api/v1/users/me`).flush(user);
    await login;

    const deletion = auth.deleteAccount('segredo123');
    const request = http.expectOne(`${API}/api/v1/account`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toEqual({ password: 'segredo123' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await deletion;

    expect(auth.isAuthenticated()).toBe(false);
    expect(storage.token).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('should keep the session when the API refuses to delete the account (wrong password)', async () => {
    storage.token = 'refresh-1';

    const deletion = auth.deleteAccount('errada');
    http
      .expectOne(`${API}/api/v1/account`)
      .flush(JSON.stringify({ detail: 'Senha incorreta.' }), { status: 403, statusText: 'Forbidden' });

    await expect(deletion).rejects.toBeDefined();
    expect(storage.token).toBe('refresh-1');
  });

  it('should not call the API to restore the session when there is no saved token', async () => {
    await auth.restoreSession();

    http.expectNone(`${API}/api/v1/auth/refresh`);
    expect(auth.isAuthenticated()).toBe(false);
  });
});
