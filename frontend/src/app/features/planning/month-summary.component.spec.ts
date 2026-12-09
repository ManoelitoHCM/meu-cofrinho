import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PlanningMonth, PlanningTravelGoal } from '../../core/api/generated/models';
import { MonthSummaryComponent } from './month-summary.component';

registerLocaleData(localePt);

const month: PlanningMonth = {
  month: '2026-12',
  income: 5000,
  committed: 3000,
  savingsTarget: 500,
  travelSavings: 0,
  generalSavings: 500,
  leftover: 2000,
  freeToSpend: 1500,
};

/** Renderiza o componente de verdade e confere as linhas e os avisos de cada situação. */
describe('MonthSummaryComponent', () => {
  /** Texto da tela, com os espaços normalizados: o pipe de moeda põe um espaço inquebrável depois do "R$". */
  function render(value: PlanningMonth, travelGoals: PlanningTravelGoal[] = []): string {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
      ],
    });
    const fixture = TestBed.createComponent(MonthSummaryComponent);
    fixture.componentRef.setInput('month', value);
    fixture.componentRef.setInput('travelGoals', travelGoals);
    fixture.detectChanges();
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
  }

  it('should show income, expenses, savings and what is free, without warnings in a good month', () => {
    const text = render(month);

    expect(text).toContain('R$ 5.000,00');
    expect(text).toContain('− R$ 3.000,00');
    expect(text).toContain('Guardar');
    expect(text).toContain('R$ 1.500,00');
    expect(text).not.toContain('Poupança');
    expect(text).not.toContain('você planeja');
  });

  it('should show the balance at the end of the month only when there is an opening one', () => {
    expect(render(month)).not.toContain('Saldo no fim do mês');
    TestBed.resetTestingModule();
    expect(render({ ...month, estimatedBalance: 2500 })).toContain('R$ 2.500,00');
    TestBed.resetTestingModule();
    // Zero é um saldo, não a falta dele.
    expect(render({ ...month, estimatedBalance: 0 })).toContain('Saldo no fim do mês');
  });

  it('should hide the savings line without a goal', () => {
    expect(render({ ...month, savingsTarget: 0, generalSavings: 0, freeToSpend: 2000 })).not.toContain('Guardar');
  });

  it('should warn when the goal does not fit and when expenses are above the income', () => {
    expect(render({ ...month, savingsTarget: 2500, generalSavings: 2500, freeToSpend: -500 })).toContain(
      'não o bastante para guardar tudo',
    );
    TestBed.resetTestingModule();
    expect(render({ ...month, committed: 6000, leftover: -1000, freeToSpend: -1500 })).toContain(
      'passam da renda',
    );
  });

  it('should split the savings between each trip and the general savings', () => {
    const text = render({ ...month, travelSavings: 400, generalSavings: 100 }, [
      { name: 'Chile', monthlyAmount: 400, lastMonth: '2027-03', shared: false },
      { name: 'Japão', monthlyAmount: 300, lastMonth: '2026-11', shared: false },
    ]);

    // Os textos dos elementos vêm colados: "Guardar" e logo o valor.
    expect(text).toContain('Guardar− R$ 500,00');
    expect(text).toContain('ChileR$ 400,00');
    expect(text).toContain('PoupançaR$ 100,00');
    // A viagem de novembro já não pede nada em dezembro.
    expect(text).not.toContain('Japão');
  });

  it('should explain when the trips ask more than the goal', () => {
    const text = render({ ...month, travelSavings: 700, generalSavings: 0, freeToSpend: 1300 }, [
      { name: 'Chile', monthlyAmount: 700, lastMonth: '2027-03', shared: true },
    ]);

    expect(text).toContain('Guardar− R$ 700,00');
    // Na meta dividida com o parceiro, o valor é só a parte de quem vê.
    expect(text).toContain('Chile (sua parte)R$ 700,00');
    expect(text).not.toContain('Poupança');
    expect(text).toContain('R$ 200,00 a mais que a meta de guardar');
  });

  it('should ask for the income when there is none', () => {
    expect(render({ ...month, income: 0, leftover: -3000, freeToSpend: -3500 })).toContain(
      'Cadastre sua renda',
    );
  });
});
