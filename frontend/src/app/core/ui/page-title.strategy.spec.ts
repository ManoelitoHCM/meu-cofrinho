import { pageTitle } from './page-title.strategy';

describe('pageTitle', () => {
  it('should put the screen name first and the app name after', () => {
    expect(pageTitle('Compras')).toBe('Compras · Meu Cofrinho');
  });

  it('should use only the app name when the route has no title', () => {
    expect(pageTitle(undefined)).toBe('Meu Cofrinho');
  });
});
