import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  purchaseCreate,
  purchaseDelete,
  purchaseList,
  purchaseUpdate,
} from '../../core/api/generated/functions';
import {
  PageResponsePurchaseSummaryResponse,
  PurchaseRequest,
  PurchaseResponse,
} from '../../core/api/generated/models';

/** Compras crescem sem limite: aqui a lista é paginada de verdade, da mais recente para a mais antiga. */
@Injectable({ providedIn: 'root' })
export class PurchaseService {
  static readonly PAGE_SIZE = 20;

  private readonly api = inject(Api);

  list(page: number, cardId?: string): Promise<PageResponsePurchaseSummaryResponse> {
    // Sem sort: o padrão da API já é data da compra, da mais recente para a mais antiga.
    return this.api.invoke(purchaseList, { page, size: PurchaseService.PAGE_SIZE, cardId });
  }

  /**
   * idempotencyKey: o mesmo valor em todas as tentativas de salvar a mesma compra. Se a resposta se
   * perder (rede caiu) e a pessoa tocar em Salvar de novo, a API devolve a compra já criada em vez de duplicar.
   */
  create(purchase: PurchaseRequest, idempotencyKey: string): Promise<PurchaseResponse> {
    return this.api.invoke(purchaseCreate, { body: purchase, 'Idempotency-Key': idempotencyKey });
  }

  update(id: string, purchase: PurchaseRequest): Promise<PurchaseResponse> {
    return this.api.invoke(purchaseUpdate, { id, body: purchase });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(purchaseDelete, { id });
  }
}
