import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import { incomeCreate, incomeDelete, incomeList, incomeUpdate } from '../../core/api/generated/functions';
import { IncomeRequest, IncomeResponse } from '../../core/api/generated/models';

/** Rendas: poucas por pessoa, então a lista vem numa página só, como as contas fixas. */
@Injectable({ providedIn: 'root' })
export class IncomeService {
  private readonly api = inject(Api);

  async list(): Promise<IncomeResponse[]> {
    const page = await this.api.invoke(incomeList, { size: 100, sort: ['name'] });
    return page.content;
  }

  create(income: IncomeRequest): Promise<IncomeResponse> {
    return this.api.invoke(incomeCreate, { body: income });
  }

  update(id: string, income: IncomeRequest): Promise<IncomeResponse> {
    return this.api.invoke(incomeUpdate, { id, body: income });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(incomeDelete, { id });
  }
}
