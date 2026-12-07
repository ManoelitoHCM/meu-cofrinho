import { toCardRequest } from './card-form.modal';

describe('toCardRequest', () => {
  it('should convert the numeric fields, which the input may give as text', () => {
    const request = toCardRequest({
      name: '  Nubank ',
      brand: 'MASTERCARD',
      creditLimit: '5.000,50',
      monthlyBudget: 1500,
      closingDaysBeforeDue: '7',
      dueDay: 10,
    });

    expect(request).toEqual({
      name: 'Nubank',
      brand: 'MASTERCARD',
      creditLimit: 5000.5,
      monthlyBudget: 1500,
      closingDaysBeforeDue: 7,
      dueDay: 10,
    });
  });

  it('should send no budget when the field is empty', () => {
    const base = { name: 'Inter', brand: 'VISA' as const, creditLimit: 1000, dueDay: 8, closingDaysBeforeDue: 7 };

    expect(toCardRequest({ ...base, monthlyBudget: null }).monthlyBudget).toBeUndefined();
    expect(toCardRequest({ ...base, monthlyBudget: '' }).monthlyBudget).toBeUndefined();
  });
});
