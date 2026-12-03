import { DefaultCategoryResponse } from '../../core/api/generated/models';
import { toRegisterRequest, toggled } from './register.page';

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
