import { toPurchaseRequest } from './purchase-form.modal';

describe('toPurchaseRequest', () => {
  it('should convert the amount and drop an empty category', () => {
    const request = toPurchaseRequest({
      description: ' Mercado ',
      totalAmount: '350.90',
      installmentCount: 3,
      purchaseDate: '2026-12-03',
      cardId: 'c1',
      categoryId: null,
    });

    expect(request).toEqual({
      description: 'Mercado',
      totalAmount: 350.9,
      installmentCount: 3,
      purchaseDate: '2026-12-03',
      cardId: 'c1',
      categoryId: undefined,
    });
  });
});
