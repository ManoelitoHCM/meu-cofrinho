import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import { mfaDisable, mfaEnable, mfaSetup, mfaStatus } from '../../core/api/generated/functions';
import { MfaEnableResponse, MfaSetupResponse, MfaStatusResponse } from '../../core/api/generated/models';

/** Verificação em duas etapas da pessoa logada. A exclusão da conta fica no AuthService (encerra a sessão). */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(Api);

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
