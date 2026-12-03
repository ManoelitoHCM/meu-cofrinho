import { HttpErrorResponse } from '@angular/common/http';

/**
 * Transforma um erro HTTP numa frase para o usuário.
 * A API sempre responde erros como ProblemDetail (type, title, status, detail), já em português.
 */
export function problemMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Algo deu errado. Tente de novo.';
  }
  if (error.status === 0) {
    return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  const detail = (error.error as { detail?: unknown } | null)?.detail;
  return typeof detail === 'string' && detail ? detail : 'Algo deu errado. Tente de novo.';
}
