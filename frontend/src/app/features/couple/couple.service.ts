import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  coupleCancelInvite,
  coupleCreateInvite,
  coupleGet,
  coupleJoin,
  coupleUnlink,
  coupleUpdateSharing,
} from '../../core/api/generated/functions';
import { CoupleInviteResponse, CoupleResponse } from '../../core/api/generated/models';

/** Casal: convite, vínculo e o que cada um compartilha. O parceiro nunca é passado: a API sabe quem é. */
@Injectable({ providedIn: 'root' })
export class CoupleService {
  private readonly api = inject(Api);

  get(): Promise<CoupleResponse> {
    return this.api.invoke(coupleGet);
  }

  createInvite(): Promise<CoupleInviteResponse> {
    return this.api.invoke(coupleCreateInvite);
  }

  cancelInvite(): Promise<void> {
    return this.api.invoke(coupleCancelInvite);
  }

  join(code: string): Promise<CoupleResponse> {
    return this.api.invoke(coupleJoin, { body: { code } });
  }

  updateSharing(shareMonthlyTotal: boolean): Promise<CoupleResponse> {
    return this.api.invoke(coupleUpdateSharing, { body: { shareMonthlyTotal } });
  }

  unlink(): Promise<void> {
    return this.api.invoke(coupleUnlink);
  }
}
