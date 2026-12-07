import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  accountChangeEmail,
  accountChangeName,
  accountChangePassword,
  accountExport,
  mfaDisable,
  mfaEnable,
  mfaSetup,
  mfaStatus,
} from '../../core/api/generated/functions';
import {
  MfaEnableResponse,
  MfaSetupResponse,
  MfaStatusResponse,
  UserResponse,
} from '../../core/api/generated/models';

/**
 * Conta da pessoa logada: nome, e-mail, senha, cópia dos dados e verificação em duas etapas.
 * A exclusão da conta fica no AuthService (encerra a sessão).
 */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(Api);

  changeName(name: string): Promise<UserResponse> {
    return this.api.invoke(accountChangeName, { body: { name } });
  }

  /** O e-mail é o login: a API pede a senha (403 se errada, 409 se o e-mail já tem conta). */
  changeEmail(email: string, password: string): Promise<UserResponse> {
    return this.api.invoke(accountChangeEmail, { body: { email, password } });
  }

  /** A API encerra as sessões dos outros aparelhos; a deste continua. */
  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return this.api.invoke(accountChangePassword, { body: { currentPassword, newPassword } });
  }

  /** ZIP com uma planilha por assunto (D-183). */
  async exportData(): Promise<Blob> {
    try {
      return await this.api.invoke(accountExport);
    } catch (error) {
      // Pedindo um arquivo (responseType 'blob'), o ProblemDetail de um erro também chega como Blob:
      // vira texto para o problemMessage() achar a mensagem.
      if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
        throw new HttpErrorResponse({
          error: await error.error.text(),
          headers: error.headers,
          status: error.status,
          statusText: error.statusText,
          url: error.url ?? undefined,
        });
      }
      throw error;
    }
  }

  mfaStatus(): Promise<MfaStatusResponse> {
    return this.api.invoke(mfaStatus);
  }

  /** Confere a senha e gera um segredo novo (ainda desligado). Chamar de novo troca o segredo. */
  mfaSetup(password: string): Promise<MfaSetupResponse> {
    return this.api.invoke(mfaSetup, { body: { password } });
  }

  /** Confirma com o primeiro código e liga. Devolve os códigos de recuperação: a única vez que aparecem. */
  mfaEnable(code: string): Promise<MfaEnableResponse> {
    return this.api.invoke(mfaEnable, { body: { code } });
  }

  mfaDisable(password: string): Promise<void> {
    return this.api.invoke(mfaDisable, { body: { password } });
  }
}
