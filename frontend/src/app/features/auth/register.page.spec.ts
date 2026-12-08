import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { DefaultCategoryResponse } from '../../core/api/generated/models';
import { AuthService } from '../../core/auth/auth.service';
import { CategoryService } from '../categories/category.service';
import { RegisterPage, toRegisterRequest, toggled } from './register.page';

describe('toggled', () => {
  it('should add a missing key and remove a present one, always returning a new set', () => {
    const empty = new Set<string>();
    const withRent = toggled(empty, 'RENT');

    expect([...withRent]).toEqual(['RENT']);
    expect(withRent).not.toBe(empty);
    expect([...toggled(withRent, 'RENT')]).toEqual([]);
  });
});

describe('toRegisterRequest', () => {
  const catalog: DefaultCategoryResponse[] = [
    { key: 'SUPERMARKET', name: 'Supermercado', color: '#1F8A5B' },
    { key: 'PHONE', name: 'Celular', color: '#7B4FD1' },
    { key: 'RENT', name: 'Aluguel', color: '#795548' },
  ];
  const form = { name: '  Ana ', email: ' ana@exemplo.com ', password: 'senha-forte' };

  it('should send the chosen categories in catalog order', () => {
    const request = toRegisterRequest(form, new Set(['RENT', 'SUPERMARKET'] as const), catalog);

    expect(request).toEqual({
      name: 'Ana',
      email: 'ana@exemplo.com',
      password: 'senha-forte',
      categories: ['SUPERMARKET', 'RENT'],
    });
  });

  it('should send an empty list when nothing was chosen or the catalog did not load', () => {
    expect(toRegisterRequest(form, new Set(), catalog).categories).toEqual([]);
    expect(toRegisterRequest(form, new Set(['RENT'] as const), []).categories).toEqual([]);
  });
});

/** As categorias são chips: precisam funcionar também pelo teclado (WCAG 2.1.1, D-219). */
describe('RegisterPage categories', () => {
  async function render() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        {
          provide: CategoryService,
          useValue: { defaults: () => Promise.resolve([{ key: 'RENT', name: 'Aluguel', color: '#795548' }]) },
        },
      ],
    });
    const fixture = TestBed.createComponent(RegisterPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, chip: fixture.nativeElement.querySelector('ion-chip') as HTMLElement };
  }

  it('should be reachable with Tab and toggle with Enter and Space', async () => {
    const { fixture, chip } = await render();
    expect(chip.getAttribute('tabindex')).toBe('0');

    chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(chip.getAttribute('aria-pressed')).toBe('true');

    const space = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    chip.dispatchEvent(space);
    fixture.detectChanges();
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    expect(space.defaultPrevented).toBe(true);
  });
});
