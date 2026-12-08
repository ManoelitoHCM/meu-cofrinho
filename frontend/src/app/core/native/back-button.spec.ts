import { backTarget } from './back-button';

describe('backTarget', () => {
  it('should leave the app from the home tab and from the login', () => {
    expect(backTarget('/inicio')).toBeNull();
    expect(backTarget('/login?returnUrl=%2Fcompras')).toBeNull();
  });

  it('should go from the sign-up back to the login', () => {
    expect(backTarget('/cadastro')).toBe('/login');
  });

  it('should go to the home tab from the other tabs and from pages opened without history', () => {
    expect(backTarget('/compras')).toBe('/inicio');
    expect(backTarget('/inicio/perfil/categorias')).toBe('/inicio');
  });
});
