import { cardForm, validCards } from './best-day.page';

describe('validCards', () => {
  it('should skip rows that are not filled in or out of range', () => {
    const empty = cardForm();
    const outOfRange = cardForm(32);
    const filled = cardForm(15);

    expect(validCards([empty, outOfRange, filled]).map((card) => card.dueDay)).toEqual([15]);
  });

  it('should name an unnamed card by its position and keep the typed name', () => {
    const named = cardForm(15);
    named.controls.name.setValue('  Nubank ');
    const unnamed = cardForm(5);

    expect(validCards([named, unnamed]).map((card) => card.name)).toEqual(['Nubank', 'Cartão 2']);
  });

  it('should turn the text the number input may return into numbers', () => {
    const form = cardForm();
    // O ion-input type="number" pode entregar texto
    form.patchValue({
      dueDay: '15' as unknown as number,
      closingDaysBeforeDue: '8' as unknown as number,
    });

    expect(validCards([form])).toEqual([{ name: 'Cartão 1', dueDay: 15, closingDaysBeforeDue: 8 }]);
  });
});
