import { Injectable, inject } from '@angular/core';

import { Api } from '../../core/api/generated/api';
import {
  categoryCreate,
  categoryDefaults,
  categoryDelete,
  categoryList,
  categoryUpdate,
} from '../../core/api/generated/functions';
import { CategoryRequest, CategoryResponse, DefaultCategoryResponse } from '../../core/api/generated/models';

/** Acesso às categorias. Como nos cartões, a lista inteira vem numa página só. */
@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly api = inject(Api);

  async list(): Promise<CategoryResponse[]> {
    const page = await this.api.invoke(categoryList, { size: 100, sort: ['name'] });
    return page.content;
  }

  /** Categorias sugeridas para marcar no cadastro. Rota pública: funciona sem login. */
  defaults(): Promise<DefaultCategoryResponse[]> {
    return this.api.invoke(categoryDefaults);
  }

  create(category: CategoryRequest): Promise<CategoryResponse> {
    return this.api.invoke(categoryCreate, { body: category });
  }

  update(id: string, category: CategoryRequest): Promise<CategoryResponse> {
    return this.api.invoke(categoryUpdate, { id, body: category });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(categoryDelete, { id });
  }
}
