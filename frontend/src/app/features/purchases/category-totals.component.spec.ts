import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CategoryTotalsResponse } from '../../core/api/generated/models';
import { CategoryTotalsComponent } from './category-totals.component';
import { WITHOUT_CATEGORY } from './purchase.service';

registerLocaleData(localePt);

/** Renderiza o componente de verdade e confere nomes, porcentagens e o toque numa categoria. */
describe('CategoryTotalsComponent', () => {
  function render(totals: CategoryTotalsResponse) {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'pt-BR' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
      ],
    });
    const fixture = TestBed.createComponent(CategoryTotalsComponent);
    fixture.componentRef.setInput('totals', totals);
    fixture.componentRef.setInput('categoryNames', new Map([['cat-mercado', 'Mercado']]));
    fixture.detectChanges();
    return fixture;
  }

  it('should show each category with its share of the total, and name the group without category', () => {
    const fixture = render({
      total: 400,
      categories: [
        { categoryId: 'cat-mercado', total: 300, itemCount: 4 },
        { categoryId: null, total: 100, itemCount: 1 },
      ],
    });
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('ion-item');

    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Mercado');
    expect(items[0].textContent).toContain('4 lançamentos');
    expect(items[0].textContent).toContain('75%');
    expect(items[1].textContent).toContain('Sem categoria');
    expect(items[1].textContent).toContain('1 lançamento');
    expect(items[1].textContent).toContain('25%');
  });

  it('should tell which category was tapped, using the list filter value', () => {
    const fixture = render({ total: 50, categories: [{ categoryId: null, total: 50, itemCount: 2 }] });
    const tapped: string[] = [];
    fixture.componentInstance.selected.subscribe((value) => tapped.push(value));

    ((fixture.nativeElement as HTMLElement).querySelector('ion-item') as HTMLElement).click();

    expect(tapped).toEqual([WITHOUT_CATEGORY]);
  });

  it('should say when the current invoices are empty', () => {
    const fixture = render({ total: 0, categories: [] });

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nada nas faturas vigentes ainda.');
  });
});
