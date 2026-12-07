import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiWakeUp } from './api-wake-up';
import { provideApiConfiguration } from './generated/api-configuration';

const HEALTH = 'http://api.test/actuator/health';

describe('ApiWakeUp', () => {
  let wakeUp: ApiWakeUp;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideApiConfiguration('http://api.test'),
      ],
    });
    wakeUp = TestBed.inject(ApiWakeUp);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('should call the health check once per minute at most', () => {
    wakeUp.wake();
    wakeUp.wake();
    http.expectOne(HEALTH).flush({ status: 'UP' });

    vi.advanceTimersByTime(60_000);
    wakeUp.wake();
    http.expectOne(HEALTH).flush({ status: 'UP' });
  });

  it('should ignore errors: without internet the login shows its own message', () => {
    wakeUp.wake();

    expect(() => http.expectOne(HEALTH).error(new ProgressEvent('error'))).not.toThrow();
  });
});
