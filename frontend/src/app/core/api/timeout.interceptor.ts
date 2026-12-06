import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { timeout } from 'rxjs';

import { ApiConfiguration } from './generated/api-configuration';

/**
 * Tempo máximo de uma chamada à API. A API dorme quando ninguém usa e leva uns 30 s para acordar (D-140);
 * a primeira chamada precisa caber aqui. Mais que isso, o servidor está fora do ar: desiste.
 */
export const API_TIMEOUT_MS = 45_000;

/**
 * Sem isso, uma chamada que nunca responde (servidor fora do ar, rede bloqueada) deixa a tela
 * girando para sempre. Com o timeout, ela falha com TimeoutError e a tela mostra o erro.
 * Fica antes do authInterceptor: o tempo vale para a chamada inteira, incluindo a renovação da sessão.
 */
export const timeoutInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(inject(ApiConfiguration).rootUrl)) {
    return next(request);
  }
  return next(request).pipe(timeout(API_TIMEOUT_MS));
};
