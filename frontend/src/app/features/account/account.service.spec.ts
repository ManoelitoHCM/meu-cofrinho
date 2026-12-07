import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { provideApiConfiguration } from '../../core/api/generated/api-configuration';
import { problemMessage } from '../../core/api/problem-message';
import { AccountService } from './account.service';

const API = 'http://api.test';

describe('AccountService', () => {
  let accounts: AccountService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideApiConfiguration(API)],
    });
    accounts = TestBed.inject(AccountService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should send the current and the new password', async () => {
    const change = accounts.changePassword('senha-atual-1', 'senha-nova-2');

    const request = http.expectOne(`${API}/api/v1/account/password`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      currentPassword: 'senha-atual-1',
      newPassword: 'senha-nova-2',
    });
    request.flush('', { status: 204, statusText: 'No Content' });
    await change;
  });

  it('should download the data copy as a file', async () => {
    const download = accounts.exportData();

    const request = http.expectOne(`${API}/api/v1/account/export`);
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['zip'], { type: 'application/zip' }));

    expect(await (await download).text()).toBe('zip');
  });

  it('should read the API message even when the error comes as a file', async () => {
    const download = accounts.exportData().catch((error: unknown) => error);

    const problem = {
      status: 429,
      detail: 'Você já baixou seus dados várias vezes nesta hora. Tente mais tarde.',
    };
    http
      .expectOne(`${API}/api/v1/account/export`)
      .flush(new Blob([JSON.stringify(problem)], { type: 'application/problem+json' }), {
        status: 429,
        statusText: 'Too Many Requests',
      });

    expect(problemMessage(await download)).toBe(problem.detail);
  });
});
