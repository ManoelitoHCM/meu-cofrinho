import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { timeout } from 'rxjs';

import { ApiConfiguration } from './generated/api-configuration';

/** Tempo máximo de uma chamada à API. Rede de celular ruim leva alguns segundos; mais que isso, desiste. */
export const API_TIMEOUT_MS = 20_000;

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
