import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { provideApiConfiguration } from './generated/api-configuration';
import { problemMessage } from './problem-message';
import { API_TIMEOUT_MS, timeoutInterceptor } from './timeout.interceptor';

describe('timeoutInterceptor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([timeoutInterceptor])),
        provideHttpClientTesting(),
        provideApiConfiguration('http://api.test'),
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('should give up on an API call that never answers, with a readable message', async () => {
    const call = firstValueFrom(TestBed.inject(HttpClient).get('http://api.test/api/v1/cards'));
    const result = call.catch((error: unknown) => error);

    vi.advanceTimersByTime(API_TIMEOUT_MS);

    expect(problemMessage(await result)).toBe('O servidor demorou para responder. Tente de novo.');
  });

  it('should wait for the API waking up (about 30 s)', async () => {
    const call = firstValueFrom(TestBed.inject(HttpClient).get('http://api.test/actuator/health'));

    vi.advanceTimersByTime(31_000);
    TestBed.inject(HttpTestingController).expectOne('http://api.test/actuator/health').flush({ status: 'UP' });

    await expect(call).resolves.toEqual({ status: 'UP' });
  });

  it('should not touch calls to other domains', () => {
    void firstValueFrom(TestBed.inject(HttpClient).get('https://outro.site/arquivo')).catch(() => null);

    vi.advanceTimersByTime(API_TIMEOUT_MS * 2);

    // Continua pendente: nenhuma falha foi provocada pelo interceptor.
    const pending = TestBed.inject(HttpTestingController).expectOne('https://outro.site/arquivo');
    expect(pending.cancelled).toBe(false);
  });
});
