import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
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
import { add } from 'ionicons/icons';

import { PurchaseSummaryResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { CardService } from '../cards/card.service';
import { CategoryService } from '../categories/category.service';
import { PurchaseFormModal } from './purchase-form.modal';
import { PurchaseService } from './purchase.service';

type Status = 'loading' | 'ready' | 'error';

/**
 * Compras, da mais recente para a mais antiga, carregadas de 20 em 20 ao rolar (infinite scroll).
 * O filtro por cartão recomeça a lista do zero.
 */
@Component({
  selector: 'app-purchases',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    IonHeader,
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
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Compras</ion-title>
      </ion-toolbar>
      @if ((cards.value()?.length ?? 0) > 1) {
        <ion-toolbar>
          <ion-select
            aria-label="Filtrar por cartão"
            interface="popover"
            class="ion-padding-horizontal"
            [value]="cardFilter()"
            (ionChange)="filterBy($event.detail.value)"
          >
            <ion-select-option [value]="null">Todos os cartões</ion-select-option>
            @for (card of cards.value(); track card.id) {
              <ion-select-option [value]="card.id">{{ card.name }}</ion-select-option>
            }
          </ion-select>
        </ion-toolbar>
      }
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (status() === 'loading') {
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
      } @else if (items().length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium"><p>Nenhuma compra lançada ainda.</p></ion-text>
          <ion-button (click)="open()">Lançar compra</ion-button>
        </div>
      } @else {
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
            <ion-icon name="add" />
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
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly cards = resource({ loader: () => this.cardService.list() });
  protected readonly categories = resource({ loader: () => this.categoryService.list() });
  protected readonly cardNames = computed(() => new Map(this.cards.value()?.map((c) => [c.id, c.name])));
  protected readonly categoryNames = computed(
    () => new Map(this.categories.value()?.map((c) => [c.id, c.name])),
  );

  protected readonly items = signal<PurchaseSummaryResponse[]>([]);
  protected readonly status = signal<Status>('loading');
  protected readonly hasMore = signal(false);
  protected readonly cardFilter = signal<string | null>(null);
  private error: unknown = null;
  private page = 0;

  constructor() {
    addIcons({ add });
    void this.loadFirstPage();
  }

  /** Volta para a primeira página (abrir a tela, filtrar, salvar, puxar para atualizar). */
  async loadFirstPage(): Promise<void> {
    if (this.items().length === 0) {
      this.status.set('loading');
    }
    try {
      const result = await this.service.list(0, this.cardFilter() ?? undefined);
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
      const result = await this.service.list(this.page + 1, this.cardFilter() ?? undefined);
      this.page = result.page;
      this.items.update((items) => [...items, ...result.content]);
      this.hasMore.set(result.page + 1 < result.totalPages);
    } catch (error) {
      await this.feedback.error(error);
    } finally {
      await event.target.complete();
    }
  }

  protected async filterBy(cardId: string | null): Promise<void> {
    this.cardFilter.set(cardId);
    this.items.set([]);
    await this.loadFirstPage();
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    // Cartões e categorias também: podem ter mudado na outra aba.
    this.cards.reload();
    this.categories.reload();
    await this.loadFirstPage();
    await event.target.complete();
  }

  protected errorMessage(): string {
    return problemMessage(this.error);
  }

  protected async open(purchase?: PurchaseSummaryResponse): Promise<void> {
    const modal = await this.modals.create({
      component: PurchaseFormModal,
      componentProps: {
        purchase,
        cards: this.cards.value() ?? [],
        categories: this.categories.value() ?? [],
      },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Compra salva.' : 'Compra apagada.');
      await this.loadFirstPage();
    }
  }
}
