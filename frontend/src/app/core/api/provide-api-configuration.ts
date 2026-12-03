import { InjectionToken, Provider } from '@angular/core';

/**
 * URL base da API, injetável em qualquer serviço.
 * Quando o cliente gerado pelo ng-openapi-gen existir (npm run api:generate), ele lê
 * a mesma URL pelo ApiConfiguration dele; este token serve ao que não passa pelo cliente.
 */
export const API_URL = new InjectionToken<string>('API_URL');

export function provideApiConfiguration(apiUrl: string): Provider {
  return { provide: API_URL, useValue: apiUrl };
}
