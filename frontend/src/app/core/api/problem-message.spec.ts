import { HttpErrorResponse } from '@angular/common/http';

import { problemMessage, problemStatus, problemType } from './problem-message';

describe('problemMessage', () => {
  it('should use the detail sent by the API', () => {
    const error = new HttpErrorResponse({ status: 409, error: { detail: 'Já existe uma categoria com esse nome.' } });

    expect(problemMessage(error)).toBe('Já existe uma categoria com esse nome.');
  });

  it('should read the detail when the body came as text (requests without response body)', () => {
    const error = new HttpErrorResponse({ status: 409, error: JSON.stringify({ detail: 'Cartão com compras.' }) });

    expect(problemMessage(error)).toBe('Cartão com compras.');
  });

  it('should explain when the server cannot be reached', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 0 }))).toContain('Sem conexão');
    // Service worker do PWA sem rede.
    expect(problemMessage(new HttpErrorResponse({ status: 504, error: '' }))).toContain('Sem conexão');
  });

  it('should look inside errors wrapped by resource()', () => {
    const wrapped = new Error('wrapped', { cause: new HttpErrorResponse({ status: 404, error: { detail: 'Não encontrado.' } }) });

    expect(problemMessage(wrapped)).toBe('Não encontrado.');
  });

  it('should fall back to a generic message', () => {
    expect(problemMessage(new Error('boom'))).toBe('Algo deu errado. Tente de novo.');
  });
});

describe('problemType', () => {
  const type = 'urn:meu-cofrinho:problem:mfa-required';

  it('should read the type from an object or text body, also inside resource() errors', () => {
    expect(problemType(new HttpErrorResponse({ status: 401, error: { type } }))).toBe(type);
    expect(problemType(new HttpErrorResponse({ status: 401, error: JSON.stringify({ type }) }))).toBe(type);
    expect(problemType(new Error('wrapped', { cause: new HttpErrorResponse({ status: 401, error: { type } }) }))).toBe(type);
  });

  it('should return null when there is no type', () => {
    expect(problemType(new HttpErrorResponse({ status: 0 }))).toBeNull();
    expect(problemType(new HttpErrorResponse({ status: 500, error: 'Internal Server Error' }))).toBeNull();
    expect(problemType(new Error('boom'))).toBeNull();
  });
});

describe('problemStatus', () => {
  it('should read the status, also inside resource() errors', () => {
    expect(problemStatus(new HttpErrorResponse({ status: 422 }))).toBe(422);
    expect(problemStatus(new Error('wrapped', { cause: new HttpErrorResponse({ status: 503 }) }))).toBe(503);
  });

  it('should return null when it is not an API response', () => {
    expect(problemStatus(new Error('boom'))).toBeNull();
  });
});
