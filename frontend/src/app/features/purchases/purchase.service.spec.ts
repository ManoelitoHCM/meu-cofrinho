import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { provideApiConfiguration } from '../../core/api/generated/api-configuration';
import { PurchaseService } from './purchase.service';

const API = 'http://api.test';
const body = {
  description: 'Mercado',
  totalAmount: 300,
  installmentCount: 3,
  purchaseDate: '2026-12-03',
  cardId: 'c1',
};

describe('PurchaseService', () => {
  let service: PurchaseService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideApiConfiguration(API)],
    });
    service = TestBed.inject(PurchaseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should send the same Idempotency-Key on every attempt to save the same purchase', () => {
    void service.create(body, 'key-1').catch(() => undefined);
    void service.create(body, 'key-1');

    const [first, retry] = http.match(`${API}/api/v1/purchases`);
    expect(first.request.headers.get('Idempotency-Key')).toBe('key-1');
    expect(retry.request.headers.get('Idempotency-Key')).toBe('key-1');
    first.error(new ProgressEvent('error'));
    retry.flush({ id: 'p1', ...body, installments: [] });
  });

  it('should ask for one page filtered by card', () => {
    void service.list(2, 'c1');

    const request = http.expectOne((r) => r.url === `${API}/api/v1/purchases`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('20');
    expect(request.request.params.get('cardId')).toBe('c1');
    request.flush({ content: [], page: 2, size: 20, totalElements: 0, totalPages: 0 });
  });
});
