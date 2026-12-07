import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  travelDepositCreate,
  travelDepositDelete,
  travelDepositList,
  travelGoalCreate,
  travelGoalDelete,
  travelGoalGet,
  travelGoalList,
  travelGoalUpdate,
} from '../../core/api/generated/functions';
import {
  TravelDepositRequest,
  TravelDepositResponse,
  TravelGoalRequest,
  TravelGoalResponse,
} from '../../core/api/generated/models';

/** Metas de viagem e seus aportes. Poucas metas e poucos aportes por meta: cada lista vem numa página só. */
@Injectable({ providedIn: 'root' })
export class TravelGoalService {
  private readonly api = inject(Api);

  async list(): Promise<TravelGoalResponse[]> {
    const page = await this.api.invoke(travelGoalList, { size: 100, sort: ['travelDate', 'name'] });
    return page.content;
  }

  get(id: string): Promise<TravelGoalResponse> {
    return this.api.invoke(travelGoalGet, { id });
  }

  create(goal: TravelGoalRequest): Promise<TravelGoalResponse> {
    return this.api.invoke(travelGoalCreate, { body: goal });
  }

  update(id: string, goal: TravelGoalRequest): Promise<TravelGoalResponse> {
    return this.api.invoke(travelGoalUpdate, { id, body: goal });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(travelGoalDelete, { id });
  }

  /** O aporte mais recente primeiro. */
  async deposits(goalId: string): Promise<TravelDepositResponse[]> {
    const page = await this.api.invoke(travelDepositList, { goalId, size: 100 });
    return page.content;
  }

  addDeposit(goalId: string, deposit: TravelDepositRequest): Promise<TravelDepositResponse> {
    return this.api.invoke(travelDepositCreate, { goalId, body: deposit });
  }

  deleteDeposit(goalId: string, id: string): Promise<void> {
    return this.api.invoke(travelDepositDelete, { goalId, id });
  }
}
