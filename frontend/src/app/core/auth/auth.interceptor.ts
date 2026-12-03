import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { ApiConfiguration } from '../api/generated/api-configuration';
import { AuthService } from './auth.service';

/**
 * Coloca o access token em toda chamada à nossa API e, se ela responder 401 (token vencido),
 * renova a sessão uma vez e repete a chamada. Se a renovação falhar, manda para o login.
 *
 * - Rotas /auth/ ficam de fora: não usam token, e um 401 no login é senha errada, não sessão vencida.
 * - Requisições para outros domínios nunca recebem o token.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const apiUrl = inject(ApiConfiguration).rootUrl;

  if (!request.url.startsWith(apiUrl) || request.url.includes('/api/v1/auth/')) {
    return next(request);
  }

  return next(withToken(request, auth.getAccessToken())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }
      return from(auth.refresh()).pipe(
        switchMap((renewed) => {
          if (!renewed) {
            if (!auth.isAuthenticated()) {
              void router.navigateByUrl('/login');
            }
            return throwError(() => error);
          }
          return next(withToken(request, auth.getAccessToken()));
        }),
      );
    }),
  );
};

function withToken(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
}
