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
  ModalController,
  RefresherCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calculatorOutline,
  calendarOutline,
  cardOutline,
  cloudOfflineOutline,
  personCircleOutline,
} from 'ionicons/icons';

import { problemMessage } from '../../core/api/problem-message';
import { AuthService } from '../../core/auth/auth.service';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { addMonths, currentMonth, today } from '../../core/ui/dates';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { cardToday, noRoomReason, rankCards } from '../cards/best-card';
import { CardService } from '../cards/card.service';
import { CategoryService } from '../categories/category.service';
import { INVOICE_STATUS } from '../invoices/invoice-labels';
import { InvoiceService } from '../invoices/invoice.service';
import { PurchaseCheckModal } from '../purchase-check/purchase-check.modal';
import { PurchaseFormModal, PurchaseFormValue } from '../purchases/purchase-form.modal';
import { monthOf } from '../report/report-text';

/**
 * Início: a fatura em aberto de cada cartão, com o uso do teto. Tocar num cartão abre a fatura.
 * O ícone no topo abre o perfil (conta, cor, categorias, ajuda e sair). O atalho "Cabe no cartão?"
 * simula uma compra antes de comprar (D-199), e o "Fechamento" mostra como foi o mês que acabou
 * (D-202). Com dois cartões ou mais, aparece qual é o melhor para comprar hoje (D-200).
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
    /* Atalhos lado a lado, entre o resumo e as faturas. */
    .shortcuts {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin: 16px 16px 0;
    }
    .shortcuts ion-card {
      margin: 0;
    }
    .shortcuts .card-head {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      padding-bottom: 16px;
    }
    /* Melhor cartão para comprar hoje: um cartão por linha, o primeiro em destaque. */
    .best-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 0;
    }
    .best-row + .best-row {
      border-top: 1px solid var(--app-border);
    }
    .best-row div {
      flex: 1;
      min-width: 0;
    }
    .best-row strong {
      font-size: 1rem;
      color: var(--ion-text-color, #000);
    }
    .best-row ion-badge {
      margin-left: 6px;
      vertical-align: middle;
    }
    .best-row p,
    .best-row .room {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    .best-row .room {
      text-align: end;
    }
    .best-row .room strong {
      display: block;
      font-size: 0.95rem;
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
        <div class="shortcuts">
          <ion-card button class="shortcut-check" (click)="check()">
            <div class="card-head">
              <span class="card-icon"><ion-icon name="calculator-outline" aria-hidden="true" /></span>
              <div>
                <h2>Cabe no cartão?</h2>
                <p>Simule antes de comprar</p>
              </div>
            </div>
          </ion-card>
          <ion-card button class="shortcut-report" routerLink="/inicio/fechamento">
            <div class="card-head">
              <span class="card-icon"><ion-icon name="calendar-outline" aria-hidden="true" /></span>
              <div>
                <h2>Fechamento</h2>
                <p>Como foi {{ lastMonth }}</p>
              </div>
            </div>
          </ion-card>
        </div>

        @if (ranking(); as ranking) {
          <p class="section-title">Melhor cartão para comprar hoje</p>
          <ion-card>
            <ion-card-content>
              @for (card of ranking; track card.cardId; let first = $first) {
                <div class="best-row">
                  <div>
                    <strong>{{ card.cardName }}</strong>
                    @if (first && card.room > 0) {
                      <ion-badge color="success">Melhor hoje</ion-badge>
                    }
                    <p>Paga em {{ card.dueDate | date: 'dd/MM' }} · {{ daysLabel(card.daysToPay) }}</p>
                  </div>
                  <span class="room">
                    @if (card.room > 0) {
                      cabem
                      <strong class="money">{{ card.room | currency }}</strong>
                    } @else {
                      {{ noRoomReason(card) }}
                    }
                  </span>
                </div>
              }
            </ion-card-content>
          </ion-card>
        }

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
  private readonly categories = inject(CategoryService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly auth = inject(AuthService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);
  private visited = false;

  protected readonly status = INVOICE_STATUS;
  protected readonly noRoomReason = noRoomReason;
  /** O mês do fechamento: o que acabou ("novembro"). */
  protected readonly lastMonth = monthOf(addMonths(currentMonth(), -1));
  protected readonly today = new Date();

  constructor() {
    addIcons({ calculatorOutline, calendarOutline, cardOutline, cloudOfflineOutline, personCircleOutline });
  }

  /** Uma chamada por cartão, em paralelo. Poucos cartões: não vale um endpoint só para isso. */
  protected readonly invoices = resource({
    loader: async () => {
      const cards = await this.cards.list();
      return Promise.all(cards.map((card) => this.invoiceService.current(card.id)));
    },
  });

  /** Com um cartão só não há o que comparar. */
  protected readonly ranking = computed(() => {
    const invoices = this.invoices.value();
    return invoices && invoices.length > 1 ? rankCards(invoices.map(cardToday), today()) : null;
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

  protected daysLabel(days: number): string {
    return days === 1 ? '1 dia para pagar' : `${days} dias para pagar`;
  }

  protected errorMessage(): string {
    return problemMessage(this.invoices.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.invoices, this.injector);
    await event.target.complete();
  }

  /** "Cabe no cartão?" (D-199). Se a pessoa decidir comprar, lança a compra daqui mesmo. */
  protected async check(): Promise<void> {
    let cards;
    let categories;
    try {
      [cards, categories] = await Promise.all([this.cards.list(), this.categories.list()]);
    } catch (error) {
      await this.feedback.error(error);
      return;
    }
    // Começa pelo melhor cartão de hoje, se algum tiver espaço.
    const best = this.ranking()?.[0];
    const checkModal = await this.modals.create({
      component: PurchaseCheckModal,
      componentProps: { cards, cardId: best && best.room > 0 ? best.cardId : undefined },
    });
    await checkModal.present();
    const { data, role } = await checkModal.onDidDismiss<Partial<PurchaseFormValue>>();
    if (role !== 'register') {
      return;
    }
    const formModal = await this.modals.create({
      component: PurchaseFormModal,
      componentProps: { cards, categories, draft: data },
    });
    await formModal.present();
    if ((await formModal.onDidDismiss()).role === 'saved') {
      await this.feedback.success('Compra salva.');
      this.invoices.reload();
    }
  }
}
