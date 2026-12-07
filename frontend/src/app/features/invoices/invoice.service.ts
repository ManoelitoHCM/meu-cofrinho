import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  invoiceCurrent,
  invoiceCurrentCategories,
  invoiceOfMonth,
  invoiceProjection,
} from '../../core/api/generated/functions';
import { CategoryTotalsResponse, InvoiceResponse, ProjectionResponse } from '../../core/api/generated/models';

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly api = inject(Api);

  /** Fatura em aberto do cartão: a que recebe as compras de hoje. */
  current(cardId: string): Promise<InvoiceResponse> {
    return this.api.invoke(invoiceCurrent, { cardId });
  }

  /** statementMonth no formato "2027-03". */
  ofMonth(cardId: string, statementMonth: string): Promise<InvoiceResponse> {
    return this.api.invoke(invoiceOfMonth, { cardId, statementMonth });
  }

  /** Total por categoria nas faturas vigentes de todos os cartões e nas contas fora do cartão do mês. */
  currentCategories(): Promise<CategoryTotalsResponse> {
    return this.api.invoke(invoiceCurrentCategories);
  }

  projection(months = 12): Promise<ProjectionResponse> {
    return this.api.invoke(invoiceProjection, { months });
  }
}
