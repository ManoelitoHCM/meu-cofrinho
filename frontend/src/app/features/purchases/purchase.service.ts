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
  PurchaseSummaryResponse,
} from '../../core/api/generated/models';

export type PurchaseSort = 'recent' | 'oldest' | 'highest' | 'lowest' | 'description';

/** Valor do filtro de categoria que pede as compras sem categoria. */
export const WITHOUT_CATEGORY = 'none';

/** Filtros e ordem da lista. null nos filtros = todos. category aceita um id ou WITHOUT_CATEGORY. */
export interface PurchaseQuery {
  cardId: string | null;
  category: string | null;
  sort: PurchaseSort;
}

/** Como cada ordem vai para o ?sort= da API (campos aceitos em D-158). */
const SORT_PARAM: Record<PurchaseSort, string> = {
  recent: 'purchaseDate,desc',
  oldest: 'purchaseDate,asc',
  highest: 'totalAmount,desc',
  lowest: 'totalAmount,asc',
  description: 'description,asc',
};

/** Compras crescem sem limite: aqui a lista é paginada de verdade. */
@Injectable({ providedIn: 'root' })
export class PurchaseService {
  static readonly PAGE_SIZE = 20;

  private readonly api = inject(Api);

  list(page: number, query: PurchaseQuery): Promise<PageResponsePurchaseSummaryResponse> {
    const withoutCategory = query.category === WITHOUT_CATEGORY;
    return this.api.invoke(purchaseList, {
      page,
      size: PurchaseService.PAGE_SIZE,
      cardId: query.cardId ?? undefined,
      categoryId: withoutCategory ? undefined : (query.category ?? undefined),
      withoutCategory: withoutCategory || undefined,
      sort: [SORT_PARAM[query.sort]],
    });
  }

  /**
   * As compras do cartão com data a partir de since (AAAA-MM-DD), das mais recentes para trás, para a
   * importação da fatura reconhecer as já lançadas (D-205). Para em 1.000 compras.
   */
  async listSince(cardId: string, since: string): Promise<PurchaseSummaryResponse[]> {
    const purchases: PurchaseSummaryResponse[] = [];
    for (let page = 0; page < 10; page++) {
      const result = await this.api.invoke(purchaseList, { page, size: 100, cardId, sort: ['purchaseDate,desc'] });
      purchases.push(...result.content.filter((purchase) => purchase.purchaseDate >= since));
      const oldest = result.content.at(-1);
      if (!oldest || oldest.purchaseDate < since || page + 1 >= result.totalPages) {
        break;
      }
    }
    return purchases;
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
