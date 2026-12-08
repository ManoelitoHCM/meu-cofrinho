import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cardOutline, cloudOfflineOutline, personCircleOutline } from 'ionicons/icons';

import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { CardService } from '../cards/card.service';
import { INVOICE_STATUS } from '../invoices/invoice-labels';
import { InvoiceService } from '../invoices/invoice.service';

/**
 * Início: a fatura em aberto de cada cartão, com o uso do teto. Tocar num cartão abre a fatura.
 * O ícone no topo abre o perfil (conta, cor, categorias, ajuda e sair).
 * Recarrega ao voltar para a aba, porque compras lançadas em outra aba mudam os totais.
 */
@Component({
  selector: 'app-home',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    StatementMonthPipe,
    BudgetBarComponent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardContent,
    IonBadge,
    IonButton,
    IonIcon,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .greeting {
      margin: 8px 20px 0;
    }
    .greeting p {
      margin: 0;
      color: var(--ion-color-medium);
      font-size: 0.9rem;
    }
    .greeting h1 {
      margin: 2px 0 0;
      font-size: 1.6rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    /* Bloco de destaque: soma das faturas abertas. */
    .hero {
      margin: 16px 16px 8px;
      padding: 20px;
      border-radius: var(--app-radius);
      color: #fff;
      background: linear-gradient(135deg, var(--app-hero-start), var(--app-hero-end));
      box-shadow: 0 8px 24px rgba(var(--ion-color-primary-rgb), 0.25);
    }
    .hero span {
      font-size: 0.85rem;
      opacity: 0.85;
    }
    .hero strong {
      display: block;
      margin-top: 4px;
      font-size: 2rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .section-title {
      margin: 20px 20px 0;
      font-size: 0.8rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ion-color-medium);
    }
    .card-head {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 16px 0;
    }
    .card-icon {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: rgba(var(--ion-color-primary-rgb), 0.12);
      color: var(--ion-color-primary);
      font-size: 22px;
      flex-shrink: 0;
    }
    .card-head div {
      flex: 1;
      min-width: 0;
    }
    .card-head h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--ion-text-color, #000);
    }
    .card-head p {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    /* ion-card-content pinta todo <p> de cinza; a classe a mais ganha na especificidade. */
    ion-card-content p.total {
      margin: 0;
      font-size: 1.75rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ion-text-color, #000);
    }
    .due {
      margin: 0 0 14px;
      font-size: 0.85rem;
      color: var(--ion-color-medium);
    }
    .limit {
      display: flex;
      justify-content: space-between;
      margin: 14px 0 0;
      padding-top: 12px;
      border-top: 1px solid var(--app-border);
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Meu Cofrinho</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/inicio/perfil" aria-label="Perfil e ajustes">
            <ion-icon slot="icon-only" name="person-circle-outline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <div class="greeting">
        <p>{{ today | date: "EEEE, d 'de' MMMM" }}</p>
        <h1>Olá, {{ firstName() }}</h1>
      </div>

      @if (grandTotal() !== null) {
        <div class="hero">
          <span>Faturas abertas · {{ invoices.value()?.length }} cartões</span>
          <strong class="money">{{ grandTotal() | currency }}</strong>
        </div>
      }

      @if (invoices.isLoading() && !invoices.hasValue()) {
        <ion-card>
          <ion-card-content>
            <ion-skeleton-text animated style="width: 40%; height: 18px" />
            <ion-skeleton-text animated style="width: 60%; height: 32px" />
            <ion-skeleton-text animated style="width: 100%" />
          </ion-card-content>
        </ion-card>
      } @else if (invoices.error()) {
        <div class="empty-state">
          <ion-icon name="cloud-offline-outline" aria-hidden="true" />
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="invoices.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (invoices.value()?.length === 0) {
        <div class="empty-state">
          <ion-icon name="card-outline" aria-hidden="true" />
          <p>Cadastre seu primeiro cartão para acompanhar as faturas e o teto de gastos.</p>
          <ion-button routerLink="/cartoes">Cadastrar cartão</ion-button>
        </div>
      } @else {
        <p class="section-title">Faturas do mês</p>
        @for (invoice of invoices.value(); track invoice.cardId) {
          <ion-card button [routerLink]="['/inicio/fatura', invoice.cardId]">
            <div class="card-head">
              <span class="card-icon"><ion-icon name="card-outline" aria-hidden="true" /></span>
              <div>
                <h2>{{ invoice.cardName }}</h2>
                <p>Fatura de {{ invoice.statementMonth | statementMonth }}</p>
              </div>
              <ion-badge [color]="status[invoice.status].color">{{ status[invoice.status].label }}</ion-badge>
            </div>
            <ion-card-content>
              <p class="total money">{{ invoice.total | currency }}</p>
              <p class="due">
                Fecha {{ invoice.closingDate | date: 'dd/MM' }} · vence {{ invoice.dueDate | date: 'dd/MM' }}
              </p>
              @if (invoice.budget; as budget) {
                <app-budget-bar [budget]="budget" />
              }
              <p class="limit">
                <span>Limite disponível</span>
                <span class="money">
                  {{ invoice.limit.available | currency }} de {{ invoice.limit.creditLimit | currency }}
                </span>
              </p>
            </ion-card-content>
          </ion-card>
        }
      }
    </ion-content>
  `,
})
export class HomePage {
  private readonly cards = inject(CardService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private visited = false;

  protected readonly status = INVOICE_STATUS;
  protected readonly today = new Date();

  constructor() {
    addIcons({ cardOutline, cloudOfflineOutline, personCircleOutline });
  }

  /** Uma chamada por cartão, em paralelo. Poucos cartões: não vale um endpoint só para isso. */
  protected readonly invoices = resource({
    loader: async () => {
      const cards = await this.cards.list();
      return Promise.all(cards.map((card) => this.invoiceService.current(card.id)));
    },
  });

  protected readonly firstName = computed(() => this.auth.user()?.name.split(' ')[0] ?? '');
  protected readonly grandTotal = computed(() => {
    const invoices = this.invoices.value();
    return invoices && invoices.length > 1 ? invoices.reduce((sum, i) => sum + i.total, 0) : null;
  });

  /** Ciclo de vida do Ionic: roda toda vez que a aba volta a aparecer (o construtor roda só uma vez). */
  ionViewWillEnter(): void {
    if (this.visited) {
      this.invoices.reload();
    }
    this.visited = true;
  }

  protected errorMessage(): string {
    return problemMessage(this.invoices.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.invoices, this.injector);
    await event.target.complete();
  }
}
