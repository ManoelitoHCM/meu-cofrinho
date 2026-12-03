import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from '@ionic/angular';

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
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonBadge,
    IonButton,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .greeting {
      margin: 16px 16px 0;
    }
    .greeting h1 {
      margin: 0;
      font-size: 1.4rem;
    }
    .greeting p {
      margin: 4px 0 0;
      color: var(--ion-color-medium);
    }
    ion-card-header {
      display: flex;
      flex-direction: row;
      justify-content: space-between;
      align-items: flex-start;
    }
    /* ion-card-content pinta todo <p> de cinza; a classe a mais ganha na especificidade. */
    ion-card-content p.total {
      margin: 0 0 4px;
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--ion-text-color, #000);
    }
    .due {
      margin: 0 0 12px;
    }
    .limit {
      margin: 12px 0 0;
      font-size: 0.8rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Meu Cofrinho</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <div class="greeting">
        <h1>Olá, {{ firstName() }}</h1>
        @if (grandTotal() !== null) {
          <p>
            Somando as faturas abertas: <strong class="money">{{ grandTotal() | currency }}</strong>
          </p>
        }
      </div>

      @if (invoices.isLoading() && !invoices.hasValue()) {
        <ion-card>
          <ion-card-content>
            <ion-skeleton-text animated style="width: 40%; height: 18px" />
            <ion-skeleton-text animated style="width: 60%; height: 32px" />
            <ion-skeleton-text animated style="width: 100%" />
          </ion-card-content>
        </ion-card>
      } @else if (invoices.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="invoices.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (invoices.value()?.length === 0) {
        <ion-card>
          <ion-card-content>
            <p>Cadastre seu primeiro cartão para acompanhar as faturas e o teto de gastos.</p>
            <ion-button routerLink="/cartoes" class="ion-margin-top">Cadastrar cartão</ion-button>
          </ion-card-content>
        </ion-card>
      } @else {
        @for (invoice of invoices.value(); track invoice.cardId) {
          <ion-card button [routerLink]="['/inicio/fatura', invoice.cardId]">
            <ion-card-header>
              <div>
                <ion-card-title>{{ invoice.cardName }}</ion-card-title>
                <ion-card-subtitle>Fatura de {{ invoice.statementMonth | statementMonth }}</ion-card-subtitle>
              </div>
              <ion-badge [color]="status[invoice.status].color">{{ status[invoice.status].label }}</ion-badge>
            </ion-card-header>
            <ion-card-content>
              <p class="total money">{{ invoice.total | currency }}</p>
              <p class="due">
                Fecha {{ invoice.closingDate | date: 'dd/MM' }} · vence {{ invoice.dueDate | date: 'dd/MM' }}
              </p>
              @if (invoice.budget; as budget) {
                <app-budget-bar [budget]="budget" />
              }
              <p class="limit">
                Limite disponível: <span class="money">{{ invoice.limit.available | currency }}</span> de
                <span class="money">{{ invoice.limit.creditLimit | currency }}</span>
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
