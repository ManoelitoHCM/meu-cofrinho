import { TestBed } from '@angular/core/testing';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['accent'];
  });

  it('should use green, the piggy bank color, when nothing was chosen', () => {
    const theme = TestBed.inject(ThemeService);
    theme.restore();

    expect(theme.accent()).toBe('green');
    expect(document.documentElement.dataset['accent']).toBe('green');
  });

  it('should apply and remember the chosen accent', () => {
    TestBed.inject(ThemeService).setAccent('purple');

    expect(document.documentElement.dataset['accent']).toBe('purple');
    expect(localStorage.getItem('meu-cofrinho.accent')).toBe('purple');
  });

  it('should restore the saved accent and ignore unknown values', () => {
    localStorage.setItem('meu-cofrinho.accent', 'teal');
    expect(TestBed.inject(ThemeService).accent()).toBe('teal');

    TestBed.resetTestingModule();
    localStorage.setItem('meu-cofrinho.accent', 'neon');
    expect(TestBed.inject(ThemeService).accent()).toBe('green');
  });
});
