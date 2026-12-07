import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { provideApiConfiguration } from '../../core/api/generated/api-configuration';
import { CardService } from './card.service';

const API = 'http://api.test';

describe('CardService', () => {
  let service: CardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideApiConfiguration(API)],
    });
    service = TestBed.inject(CardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should load every card in one page, sorted by name', async () => {
    const cards = service.list();

    const request = http.expectOne((r) => r.url === `${API}/api/v1/cards`);
    expect(request.request.params.get('size')).toBe('100');
    expect(request.request.params.get('sort')).toBe('name');
    request.flush({ content: [{ id: 'c1', name: 'Nubank' }], page: 0, size: 100, totalElements: 1, totalPages: 1 });

    expect(await cards).toEqual([{ id: 'c1', name: 'Nubank' }]);
  });

  it('should update a card with PUT on its id', async () => {
    const body = { name: 'Inter', brand: 'VISA' as const, creditLimit: 1000, dueDay: 8, closingDaysBeforeDue: 7 };
    const saved = service.update('c1', body);

    const request = http.expectOne(`${API}/api/v1/cards/c1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(body);
    request.flush({ id: 'c1', ...body });

    expect((await saved).id).toBe('c1');
  });
});
