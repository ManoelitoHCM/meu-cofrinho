import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { provideApiConfiguration } from '../api/generated/api-configuration';
import { ApiHealthService } from './api-health.service';

/** HttpTestingController intercepta as chamadas HTTP: o teste decide a resposta, sem backend. */
describe('ApiHealthService', () => {
  let service: ApiHealthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideApiConfiguration('http://api.test')],
    });
    service = TestBed.inject(ApiHealthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should report online when the API answers UP', async () => {
    const result = firstValueFrom(service.check());
    http.expectOne('http://api.test/actuator/health').flush({ status: 'UP' });

    expect(await result).toBe('online');
  });

  it('should report offline when the request fails', async () => {
    const result = firstValueFrom(service.check());
    http.expectOne('http://api.test/actuator/health').error(new ProgressEvent('error'));

    expect(await result).toBe('offline');
  });
});
