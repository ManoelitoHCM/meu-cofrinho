import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BudgetBarComponent } from './budget-bar.component';

registerLocaleData(localePt);

/** Renderiza o componente de verdade e confere o texto e a cor da barra. */
describe('BudgetBarComponent', () => {
  // O wrapper do Ionic passa a cor como propriedade do elemento, não como atributo.
  const barColor = (element: HTMLElement) =>
    (element.querySelector('ion-progress-bar') as HTMLElement & { color?: string }).color;

  function render(budget: { budget: number; remaining: number; usagePercent: number; overBudget: boolean }) {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
      ],
    });
    const fixture = TestBed.createComponent(BudgetBarComponent);
    fixture.componentRef.setInput('budget', budget);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('should show what is left and stay green below 80%', () => {
    const element = render({ budget: 1000, remaining: 400, usagePercent: 60, overBudget: false });

    expect(element.textContent).toContain('Restam R$');
    expect(element.textContent).toContain('400,00');
    expect(barColor(element)).toBe('success');
  });

  it('should turn red and show how much it went over', () => {
    const element = render({ budget: 1000, remaining: -250, usagePercent: 125, overBudget: true });

    expect(element.textContent).toContain('Estourou R$');
    expect(element.textContent).toContain('250,00');
    expect(barColor(element)).toBe('danger');
  });
});
