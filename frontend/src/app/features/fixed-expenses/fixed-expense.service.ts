import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  fixedExpenseCreate,
  fixedExpenseDelete,
  fixedExpenseList,
  fixedExpenseUpdate,
} from '../../core/api/generated/functions';
import { FixedExpenseRequest, FixedExpenseResponse } from '../../core/api/generated/models';

/** Contas fixas: poucas por pessoa, então a lista vem numa página só, como cartões e categorias. */
@Injectable({ providedIn: 'root' })
export class FixedExpenseService {
  private readonly api = inject(Api);

  async list(): Promise<FixedExpenseResponse[]> {
    const page = await this.api.invoke(fixedExpenseList, { size: 100, sort: ['name'] });
    return page.content;
  }

  create(expense: FixedExpenseRequest): Promise<FixedExpenseResponse> {
    return this.api.invoke(fixedExpenseCreate, { body: expense });
  }

  update(id: string, expense: FixedExpenseRequest): Promise<FixedExpenseResponse> {
    return this.api.invoke(fixedExpenseUpdate, { id, body: expense });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(fixedExpenseDelete, { id });
  }
}
