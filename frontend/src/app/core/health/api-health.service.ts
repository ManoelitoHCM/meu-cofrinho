import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiConfiguration } from '../api/generated/api-configuration';

export type ApiStatus = 'online' | 'offline';

/** Pergunta à API se ela está de pé (GET /actuator/health). Nunca lança erro: devolve 'offline'. */
@Injectable({ providedIn: 'root' })
export class ApiHealthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(ApiConfiguration).rootUrl;

  check(): Observable<ApiStatus> {
    return this.http.get<{ status: string }>(`${this.apiUrl}/actuator/health`).pipe(
      map((response) => (response.status === 'UP' ? 'online' : 'offline')),
      catchError(() => of<ApiStatus>('offline')),
    );
  }
}
