import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiConfiguration } from './generated/api-configuration';

/** Acordada, a API só volta a dormir depois de uns minutos sem uso: uma chamada por minuto basta. */
const MIN_INTERVAL_MS = 60_000;

/**
 * A API dorme quando ninguém usa (Azure, D-140) e leva uns 20 segundos para acordar.
 * A tela de login chama isto ao abrir: enquanto a pessoa digita, a API já vai subindo (D-182).
 * O cadastro não precisa: ele já busca as categorias sugeridas ao abrir.
 */
@Injectable({ providedIn: 'root' })
export class ApiWakeUp {
  private readonly http = inject(HttpClient);
  private readonly rootUrl = inject(ApiConfiguration).rootUrl;
  private lastCall = 0;

  wake(): void {
    const now = Date.now();
    if (now - this.lastCall < MIN_INTERVAL_MS) {
      return;
    }
    this.lastCall = now;
    // Só acorda: a resposta (ou o erro, se estiver sem internet) não interessa.
    this.http.get(`${this.rootUrl}/actuator/health`).subscribe({ error: () => undefined });
  }
}
