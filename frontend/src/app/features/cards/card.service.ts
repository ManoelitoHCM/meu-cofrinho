import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import { cardCreate, cardDelete, cardList, cardUpdate } from '../../core/api/generated/functions';
import { CardRequest, CardResponse } from '../../core/api/generated/models';

/**
 * Acesso aos cartões. Ninguém tem dezenas de cartões: a lista vem numa página só (o máximo da API é 100),
 * sem paginação na tela.
 */
@Injectable({ providedIn: 'root' })
export class CardService {
  private readonly api = inject(Api);

  async list(): Promise<CardResponse[]> {
    const page = await this.api.invoke(cardList, { size: 100, sort: ['name'] });
    return page.content;
  }

  create(card: CardRequest): Promise<CardResponse> {
    return this.api.invoke(cardCreate, { body: card });
  }

  update(id: string, card: CardRequest): Promise<CardResponse> {
    return this.api.invoke(cardUpdate, { id, body: card });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(cardDelete, { id });
  }
}
