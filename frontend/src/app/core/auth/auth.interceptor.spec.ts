import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { provideApiConfiguration } from '../api/generated/api-configuration';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const API = 'http://api.test';

/** O AuthService é trocado por um dublê: aqui só interessa o que o interceptor faz com a requisição. */
describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: { getAccessToken: ReturnType<typeof vi.fn>; refresh: ReturnType<typeof vi.fn>; isAuthenticated: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = {
      getAccessToken: vi.fn().mockReturnValue('access-1'),
      refresh: vi.fn(),
      isAuthenticated: vi.fn().mockReturnValue(true),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        provideApiConfiguration(API),
        { provide: AuthService, useValue: auth },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should send the access token to the API', () => {
    client.get(`${API}/api/v1/cards`).subscribe();

    expect(http.expectOne(`${API}/api/v1/cards`).request.headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('should not send the token to auth endpoints or other domains', () => {
    client.post(`${API}/api/v1/auth/login`, {}).subscribe();
    client.get('https://outro-site.com/dados').subscribe();

    expect(http.expectOne(`${API}/api/v1/auth/login`).request.headers.has('Authorization')).toBe(false);
    expect(http.expectOne('https://outro-site.com/dados').request.headers.has('Authorization')).toBe(false);
  });

  it('should refresh once and retry the request with the new token after a 401', async () => {
    auth.refresh.mockImplementation(async () => {
      auth.getAccessToken.mockReturnValue('access-2');
      return true;
    });
    const response = firstValueFrom(client.get(`${API}/api/v1/cards`));

    http.expectOne(`${API}/api/v1/cards`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    const retry = http.expectOne(`${API}/api/v1/cards`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ content: [] });

    expect(await response).toEqual({ content: [] });
    expect(auth.refresh).toHaveBeenCalledTimes(1);
  });

  it('should go to the login page when the session cannot be renewed', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.refresh.mockResolvedValue(false);
    auth.isAuthenticated.mockReturnValue(false);
    const response = firstValueFrom(client.get(`${API}/api/v1/cards`));

    http.expectOne(`${API}/api/v1/cards`).flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(response).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
