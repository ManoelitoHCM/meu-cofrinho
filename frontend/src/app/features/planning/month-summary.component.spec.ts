import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PlanningMonth } from '../../core/api/generated/models';
import { MonthSummaryComponent } from './month-summary.component';

registerLocaleData(localePt);

const month: PlanningMonth = {
  month: '2026-12',
  income: 5000,
  committed: 3000,
  savingsTarget: 500,
  leftover: 2000,
  freeToSpend: 1500,
};

/** Renderiza o componente de verdade e confere as linhas e os avisos de cada situação. */
describe('MonthSummaryComponent', () => {
  /** Texto da tela, com os espaços normalizados: o pipe de moeda põe um espaço inquebrável depois do "R$". */
  function render(value: PlanningMonth): string {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
      ],
    });
    const fixture = TestBed.createComponent(MonthSummaryComponent);
    fixture.componentRef.setInput('month', value);
    fixture.detectChanges();
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
  }

  it('should show income, expenses, savings and what is free, without warnings in a good month', () => {
    const text = render(month);

    expect(text).toContain('R$ 5.000,00');
    expect(text).toContain('− R$ 3.000,00');
    expect(text).toContain('Guardar');
    expect(text).toContain('R$ 1.500,00');
    expect(text).not.toContain('meta pede');
  });

  it('should hide the savings line without a goal', () => {
    expect(render({ ...month, savingsTarget: 0, freeToSpend: 2000 })).not.toContain('Guardar');
  });

  it('should warn when the goal does not fit and when expenses are above the income', () => {
    expect(render({ ...month, savingsTarget: 2500, freeToSpend: -500 })).toContain(
      'não o bastante para guardar tudo',
    );
    TestBed.resetTestingModule();
    expect(render({ ...month, committed: 6000, leftover: -1000, freeToSpend: -1500 })).toContain(
      'passam da renda',
    );
  });

  it('should ask for the income when there is none', () => {
    expect(render({ ...month, income: 0, leftover: -3000, freeToSpend: -3500 })).toContain(
      'Cadastre sua renda',
    );
  });
});
