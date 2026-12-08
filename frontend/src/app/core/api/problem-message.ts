import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';

/**
 * Transforma um erro HTTP numa frase para o usuário.
 * A API sempre responde erros como ProblemDetail (type, title, status, detail), já em português.
 */
export function problemMessage(error: unknown): string {
  // O resource() embrulha erros que não são Error (caso do HttpErrorResponse): o original fica em cause.
  if (error instanceof Error && error.cause !== undefined) {
    return problemMessage(error.cause);
  }
  // Chamada encerrada pelo timeoutInterceptor.
  if (error instanceof TimeoutError) {
    return 'O servidor demorou para responder. Tente de novo.';
  }
  if (!(error instanceof HttpErrorResponse)) {
    return 'Algo deu errado. Tente de novo.';
  }
  // 0: o navegador não alcançou o servidor. 504: o mesmo, respondido pelo service worker do PWA
  // (ele devolve 504 quando a rede falha) ou por um proxy na frente da API.
  if (error.status === 0 || error.status === 504) {
    return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  const detail = (parseBody(error.error) as { detail?: unknown } | null)?.detail;
  return typeof detail === 'string' && detail ? detail : 'Algo deu errado. Tente de novo.';
}

/**
 * O "type" do ProblemDetail: identifica o tipo do erro sem depender do texto da mensagem
 * (ex.: o login pedindo o código do MFA). null quando não é um erro da API.
 */
export function problemType(error: unknown): string | null {
  if (error instanceof Error && error.cause !== undefined) {
    return problemType(error.cause);
  }
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const type = (parseBody(error.error) as { type?: unknown } | null)?.type;
  return typeof type === 'string' ? type : null;
}

/**
 * O status HTTP do erro (ex.: 422 para um link de senha que não vale mais). null quando não é
 * um erro de resposta da API.
 */
export function problemStatus(error: unknown): number | null {
  if (error instanceof Error && error.cause !== undefined) {
    return problemStatus(error.cause);
  }
  return error instanceof HttpErrorResponse ? error.status : null;
}

/**
 * Chamadas sem corpo de resposta (DELETE, logout) são feitas com responseType 'text',
 * e aí o ProblemDetail de um erro chega como texto JSON, não como objeto.
 */
function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') {
    return body;
  }
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}
