import { signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CONTACT_EMAIL, LEGAL_UPDATED_AT, RESPONSIBLE_NAME } from '../../core/contact';
import { PrivacyPage } from './privacy.page';
import { TermsPage } from './terms.page';

/** O que a LGPD e o CDC pedem que esteja escrito: quem responde, como falar com ele e a versão em vigor. */
describe('Páginas legais', () => {
  function render(page: Type<unknown>) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: signal(false) } }],
    });
    const fixture = TestBed.createComponent(page);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  for (const page of [PrivacyPage, TermsPage]) {
    it(`${page.name} should name the responsible person, the contact e-mail and the version date`, () => {
      const element = render(page);

      expect(element.textContent).toContain(RESPONSIBLE_NAME);
      expect(element.querySelector(`a[href="mailto:${CONTACT_EMAIL}"]`)).not.toBeNull();
      expect(element.textContent).toContain(LEGAL_UPDATED_AT);
    });
  }

  it('should tell where to download and delete the data, and the legal bases', () => {
    const text = render(PrivacyPage).textContent;

    expect(text).toContain('Baixar meus dados');
    expect(text).toContain('Excluir conta');
    expect(text).toContain('art. 7º, V');
    expect(text).toContain('art. 33, IX');
  });

  it('should keep the 7-day right of withdrawal, the consumer forum and link the licenses', () => {
    const element = render(TermsPage);

    expect(element.textContent).toContain('art. 49');
    expect(element.textContent).toContain('foro do seu domicílio');
    expect(element.querySelector('a[href$="/3rdpartylicenses.txt"]')).not.toBeNull();
  });
});
