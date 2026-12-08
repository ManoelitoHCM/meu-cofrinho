import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ActionSheetController,
  InfiniteScrollCustomEvent,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonItem,
  IonLabel,
  IonList,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
  RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, calculatorOutline, documentAttachOutline, swapVertical } from 'ionicons/icons';

import { PurchaseSummaryResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { CardService } from '../cards/card.service';
import { CategoryService } from '../categories/category.service';
import { InvoiceService } from '../invoices/invoice.service';
import { PurchaseCheckModal } from '../purchase-check/purchase-check.modal';
import { ImportStatementModal } from '../purchase-import/import-statement.modal';
import { CategoryTotalsComponent } from './category-totals.component';
import { PurchaseFormModal, PurchaseFormValue } from './purchase-form.modal';
import { PurchaseService, PurchaseSort, WITHOUT_CATEGORY } from './purchase.service';

type Status = 'loading' | 'ready' | 'error';
type View = 'list' | 'categories';

const SORT_LABELS: Record<PurchaseSort, string> = {
  recent: 'Mais recentes',
  oldest: 'Mais antigas',
  highest: 'Maior valor',
  lowest: 'Menor valor',
  description: 'Descrição (A a Z)',
};

/**
 * Compras em duas visões:
 * - Lista: carregada de 20 em 20 ao rolar (infinite scroll). Filtro por cartão e por categoria, e a
 *   ordem escolhida no botão do topo; mudar qualquer um recomeça a lista do zero (D-158).
 * - Por categoria: quanto cada categoria soma nas faturas vigentes (D-159).
 */
@Component({
  selector: 'app-purchases',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    CategoryTotalsComponent,
    IonHeader,
    IonButtons,
    IonSegment,
    IonSegmentButton,
    IonToolbar,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSelect,
    IonSelectOption,
    IonList,
    IonItem,
    IonLabel,
    IonSkeletonText,
    IonText,
    IonButton,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonFab,
    IonFabButton,
    IonIcon,
  ],
  styles: `
    .amount {
      text-align: end;
    }
    /* Espaço no fim da lista para o botão + não cobrir o último valor. */
    .fab-space {
      height: 88px;
    }
    .amount p {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    .filters {
      display: flex;
      gap: 8px;
      padding: 0 16px;
    }
    .filters ion-select {
      flex: 1;
      min-width: 0;
    }
    .sort-hint {
      margin: 8px 16px 0;
      font-size: 0.85rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Compras</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="check()" aria-label="Cabe no cartão?">
            <ion-icon slot="icon-only" name="calculator-outline" aria-hidden="true" />
          </ion-button>
          <ion-button (click)="importStatement()" aria-label="Importar fatura">
            <ion-icon slot="icon-only" name="document-attach-outline" aria-hidden="true" />
          </ion-button>
          @if (view() === 'list') {
            <ion-button (click)="chooseSort()" aria-label="Ordenar">
              <ion-icon slot="icon-only" name="swap-vertical" aria-hidden="true" />
            </ion-button>
          }
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="view()" (ionChange)="showView($event.detail.value)">
          <ion-segment-button value="list"><ion-label>Lista</ion-label></ion-segment-button>
          <ion-segment-button value="categories"><ion-label>Por categoria</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>
      @if (view() === 'list' && (hasManyCards() || hasCategories())) {
        <ion-toolbar>
          <div class="filters">
            @if (hasManyCards()) {
              <ion-select
                aria-label="Filtrar por cartão"
                interface="popover"
                [value]="cardFilter()"
                (ionChange)="filterByCard($event.detail.value)"
              >
                <ion-select-option [value]="null">Todos os cartões</ion-select-option>
                @for (card of cards.value(); track card.id) {
                  <ion-select-option [value]="card.id">{{ card.name }}</ion-select-option>
                }
              </ion-select>
            }
            @if (hasCategories()) {
              <ion-select
                aria-label="Filtrar por categoria"
                interface="popover"
                [value]="categoryFilter()"
                (ionChange)="filterByCategory($event.detail.value)"
              >
                <ion-select-option [value]="null">Todas as categorias</ion-select-option>
                <ion-select-option [value]="withoutCategory">Sem categoria</ion-select-option>
                @for (category of categories.value(); track category.id) {
                  <ion-select-option [value]="category.id">{{ category.name }}</ion-select-option>
                }
              </ion-select>
            }
          </div>
        </ion-toolbar>
      }
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (view() === 'categories') {
        @if (categoryTotals.hasValue()) {
          <app-category-totals
            [totals]="categoryTotals.value()"
            [categoryNames]="categoryNames()"
            (selected)="showCategory($event)"
          />
        } @else if (categoryTotals.error()) {
          <div class="ion-padding ion-text-center">
            <ion-text color="danger"><p>{{ categoryTotalsError() }}</p></ion-text>
            <ion-button fill="outline" (click)="categoryTotals.reload()">Tentar de novo</ion-button>
          </div>
        } @else {
          <ion-list inset>
            @for (i of [1, 2, 3]; track i) {
              <ion-item>
                <ion-label>
                  <h2><ion-skeleton-text animated style="width: 50%" /></h2>
                  <p><ion-skeleton-text animated style="width: 30%" /></p>
                </ion-label>
              </ion-item>
            }
          </ion-list>
        }
      } @else if (status() === 'loading') {
        <ion-list inset>
          @for (i of [1, 2, 3, 4]; track i) {
            <ion-item>
              <ion-label>
                <h2><ion-skeleton-text animated style="width: 60%" /></h2>
                <p><ion-skeleton-text animated style="width: 40%" /></p>
              </ion-label>
            </ion-item>
          }
        </ion-list>
      } @else if (status() === 'error') {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="loadFirstPage()">Tentar de novo</ion-button>
        </div>
      } @else if (cards.value()?.length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium"><p>Para lançar compras, cadastre primeiro um cartão.</p></ion-text>
          <ion-button routerLink="/cartoes">Cadastrar cartão</ion-button>
        </div>
      } @else if (items().length === 0 && isFiltered()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium"><p>Nenhuma compra com esses filtros.</p></ion-text>
          <ion-button fill="outline" (click)="clearFilters()">Limpar filtros</ion-button>
        </div>
      } @else if (items().length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium"><p>Nenhuma compra lançada ainda.</p></ion-text>
          <ion-button (click)="open()">Lançar compra</ion-button>
        </div>
      } @else {
        @if (sort() !== 'recent') {
          <ion-text color="medium"><p class="sort-hint">Ordem: {{ sortLabel() }}</p></ion-text>
        }
        <ion-list inset>
          @for (purchase of items(); track purchase.id) {
            <ion-item button (click)="open(purchase)">
              <ion-label>
                <h2>{{ purchase.description }}</h2>
                <p>
                  {{ purchase.purchaseDate | date: 'dd/MM' }} · {{ cardNames().get(purchase.cardId) }}
                  @if (purchase.categoryId && categoryNames().get(purchase.categoryId); as category) {
                    · {{ category }}
                  }
                </p>
              </ion-label>
              <div slot="end" class="amount">
                <div class="money">{{ purchase.totalAmount | currency }}</div>
                @if (purchase.installmentCount > 1) {
                  <p class="money">{{ purchase.installmentCount }}x {{ purchase.installmentAmount | currency }}</p>
                }
              </div>
            </ion-item>
          }
        </ion-list>

        <ion-infinite-scroll [disabled]="!hasMore()" (ionInfinite)="loadNextPage($event)">
          <ion-infinite-scroll-content />
        </ion-infinite-scroll>
        <div class="fab-space"></div>
      }

      @if (cards.value()?.length) {
        <ion-fab slot="fixed" vertical="bottom" horizontal="end">
          <ion-fab-button (click)="open()" aria-label="Nova compra">
            <ion-icon name="add" aria-hidden="true" />
          </ion-fab-button>
        </ion-fab>
      }
    </ion-content>
  `,
})
export class PurchasesPage {
  private readonly service = inject(PurchaseService);
  private readonly cardService = inject(CardService);
  private readonly categoryService = inject(CategoryService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly modals = inject(ModalController);
  private readonly actionSheets = inject(ActionSheetController);
  private readonly feedback = inject(FeedbackService);

  protected readonly withoutCategory = WITHOUT_CATEGORY;

  protected readonly cards = resource({ loader: () => this.cardService.list() });
  protected readonly categories = resource({ loader: () => this.categoryService.list() });
  protected readonly cardNames = computed(() => new Map(this.cards.value()?.map((c) => [c.id, c.name])));
  protected readonly categoryNames = computed(
    () => new Map(this.categories.value()?.map((c) => [c.id, c.name])),
  );

  protected readonly hasManyCards = computed(() => (this.cards.value()?.length ?? 0) > 1);
  protected readonly hasCategories = computed(() => (this.categories.value()?.length ?? 0) > 0);

  protected readonly view = signal<View>('list');
  protected readonly items = signal<PurchaseSummaryResponse[]>([]);
  protected readonly status = signal<Status>('loading');
  protected readonly hasMore = signal(false);
  protected readonly cardFilter = signal<string | null>(null);
  /** id da categoria, WITHOUT_CATEGORY ou null (todas). */
  protected readonly categoryFilter = signal<string | null>(null);
  protected readonly sort = signal<PurchaseSort>('recent');
  protected readonly sortLabel = computed(() => SORT_LABELS[this.sort()]);
  protected readonly isFiltered = computed(() => this.cardFilter() !== null || this.categoryFilter() !== null);

  /** Só busca quando a visão por categoria é aberta pela primeira vez. */
  protected readonly categoryTotals = resource({
    params: () => (this.view() === 'categories' ? true : undefined),
    loader: () => this.invoiceService.currentCategories(),
  });

  private error: unknown = null;
  private page = 0;

  constructor() {
    addIcons({ add, calculatorOutline, documentAttachOutline, swapVertical });
    void this.loadFirstPage();
  }

  /** Volta para a primeira página (abrir a tela, filtrar, salvar, puxar para atualizar). */
  async loadFirstPage(): Promise<void> {
    if (this.items().length === 0) {
      this.status.set('loading');
    }
    try {
      const result = await this.service.list(0, this.query());
      this.page = 0;
      this.items.set(result.content);
      this.hasMore.set(result.totalPages > 1);
      this.status.set('ready');
    } catch (error) {
      this.error = error;
      this.status.set('error');
    }
  }

  protected async loadNextPage(event: InfiniteScrollCustomEvent): Promise<void> {
    try {
      const result = await this.service.list(this.page + 1, this.query());
      this.page = result.page;
      this.items.update((items) => [...items, ...result.content]);
      this.hasMore.set(result.page + 1 < result.totalPages);
    } catch (error) {
      await this.feedback.error(error);
    } finally {
      await event.target.complete();
    }
  }

  protected async filterByCard(cardId: string | null): Promise<void> {
    this.cardFilter.set(cardId);
    await this.restartList();
  }

  protected async filterByCategory(category: string | null): Promise<void> {
    this.categoryFilter.set(category);
    await this.restartList();
  }

  protected async clearFilters(): Promise<void> {
    this.cardFilter.set(null);
    this.categoryFilter.set(null);
    await this.restartList();
  }

  protected showView(view: unknown): void {
    this.view.set(view === 'categories' ? 'categories' : 'list');
  }

  /** Tocou numa categoria na visão por categoria: abre a lista só com ela, de todos os cartões. */
  protected async showCategory(category: string): Promise<void> {
    this.view.set('list');
    this.cardFilter.set(null);
    this.categoryFilter.set(category);
    await this.restartList();
  }

  protected async chooseSort(): Promise<void> {
    const options = Object.keys(SORT_LABELS) as PurchaseSort[];
    const sheet = await this.actionSheets.create({
      header: 'Ordenar compras',
      buttons: [
        ...options.map((option) => ({
          text: SORT_LABELS[option],
          role: option === this.sort() ? 'selected' : undefined,
          data: option,
        })),
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
    const { data } = await sheet.onDidDismiss<PurchaseSort>();
    if (data && data !== this.sort()) {
      this.sort.set(data);
      await this.restartList();
    }
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    // Cartões e categorias também: podem ter mudado na outra aba.
    this.cards.reload();
    this.categories.reload();
    if (this.view() === 'categories') {
      this.categoryTotals.reload();
    }
    await this.loadFirstPage();
    await event.target.complete();
  }

  protected errorMessage(): string {
    return problemMessage(this.error);
  }

  protected categoryTotalsError(): string {
    return problemMessage(this.categoryTotals.error());
  }

  private query() {
    return { cardId: this.cardFilter(), category: this.categoryFilter(), sort: this.sort() };
  }

  /** Filtro ou ordem mudaram: a lista recomeça do zero, mostrando o carregamento. */
  private async restartList(): Promise<void> {
    this.items.set([]);
    await this.loadFirstPage();
  }

  protected async open(
    purchase?: PurchaseSummaryResponse,
    draft?: Partial<PurchaseFormValue>,
  ): Promise<void> {
    const modal = await this.modals.create({
      component: PurchaseFormModal,
      componentProps: {
        purchase,
        draft,
        cards: this.cards.value() ?? [],
        categories: this.categories.value() ?? [],
      },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Compra salva.' : 'Compra apagada.');
      this.categoryTotals.reload();
      await this.loadFirstPage();
    }
  }

  /** Importar a fatura do banco em CSV ou OFX (D-205). */
  protected async importStatement(): Promise<void> {
    const cards = this.cards.value() ?? [];
    if (cards.length === 0) {
      await this.feedback.warn('Cadastre o cartão antes de importar a fatura dele.');
      return;
    }
    const modal = await this.modals.create({ component: ImportStatementModal, componentProps: { cards } });
    await modal.present();
    const { data, role } = await modal.onDidDismiss<number>();
    if (role === 'imported' && data) {
      await this.feedback.success(data === 1 ? '1 compra importada.' : `${data} compras importadas.`);
      this.categoryTotals.reload();
      await this.loadFirstPage();
    }
  }

  /** "Cabe no cartão?" (D-199): simula antes; se a pessoa decidir, abre o formulário já preenchido. */
  protected async check(): Promise<void> {
    const modal = await this.modals.create({
      component: PurchaseCheckModal,
      componentProps: { cards: this.cards.value() ?? [] },
    });
    await modal.present();
    const { data, role } = await modal.onDidDismiss<Partial<PurchaseFormValue>>();
    if (role === 'register') {
      await this.open(undefined, data);
    }
  }
}
