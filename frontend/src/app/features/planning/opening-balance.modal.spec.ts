import { toOpeningBalanceRequest } from './opening-balance.modal';

describe('toOpeningBalanceRequest', () => {
  it('should send the typed balance, negative only with the toggle on', () => {
    expect(toOpeningBalanceRequest({ amount: '1.234,56', negative: false })).toEqual({ amount: 1234.56 });
    expect(toOpeningBalanceRequest({ amount: '350,00', negative: true })).toEqual({ amount: -350 });
  });

  it('should treat an empty field as zero', () => {
    expect(toOpeningBalanceRequest({ amount: '', negative: false })).toEqual({ amount: 0 });
    expect(toOpeningBalanceRequest({ amount: null, negative: true })).toEqual({ amount: 0 });
  });
});
