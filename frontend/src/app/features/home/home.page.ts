import { CurrencyPipe, DatePipe, LowerCasePipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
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
  chevronForward,
  cloudOfflineOutline,
  personCircleOutline,
} from 'ionicons/icons';

import { problemMessage } from '../../core/api/problem-message';
import { BudgetBarComponent } from '../../core/ui/budget-bar.component';
import { LegalNoticeService } from '../../core/legal-notice';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { addMonths, currentMonth, daysBetween, today } from '../../core/ui/dates';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { RankedCard, cardToday, noRoomReason, rankCards } from '../cards/best-card';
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
 * (D-202). Com dois cartões ou mais, aparecem o total, quanto ainda cabe nos tetos e qual é o
 * melhor cartão para comprar hoje, com a linha do tempo até o vencimento (D-200, D-210).
 * Recarrega ao voltar para a aba, porque compras lançadas em outra aba mudam os totais.
 */
@Component({
  selector: 'app-home',
  imports: [
    CurrencyPipe,
    DatePipe,
    LowerCasePipe,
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
    IonButton,
    IonIcon,
    IonSkeletonText,
    IonText,
  ],
  styles: `
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand img {
      border-radius: 8px;
    }
    .heading {
      margin: 8px 20px 0;
    }
    .heading p {
      margin: 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    .heading p::first-letter {
      text-transform: uppercase;
    }
    .heading h1 {
      margin: 4px 0 0;
      font-size: 2rem;
      line-height: 1.15;
      text-transform: capitalize;
    }
    ion-card-content {
      padding: 20px;
    }
    /* ion-card-content pinta todo <p> de cinza; as classes a mais ganham na especificidade. */
    ion-card-content p.label {
      margin: 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    ion-card-content p.total {
      margin: 4px 0 0;
      font-size: 2.75rem;
      line-height: 1.05;
      color: var(--ion-text-color);
    }
    .track {
      height: 8px;
      margin-top: 16px;
      border-radius: 4px;
      background: var(--app-raised);
      overflow: hidden;
    }
    .track div {
      height: 100%;
      border-radius: 4px;
      background: var(--ion-color-success);
    }
    .track div.over {
      background: var(--ion-color-danger);
    }
    ion-card-content p.room-line {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 12px 0 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    .room-line strong,
    .room strong {
      font-weight: 600;
      color: var(--ion-text-color);
    }
    /* Atalhos lado a lado, entre o resumo e as faturas. */
    .shortcuts {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin: 12px 16px 0;
    }
    .shortcuts ion-card {
      margin: 0;
    }
    .shortcuts ion-card-content {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
    }
    .shortcuts ion-icon {
      font-size: 22px;
      color: var(--ion-color-primary);
    }
    .shortcuts h2 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--ion-text-color);
    }
    ion-card-content.shortcut p {
      margin: 2px 0 0;
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
    /* Melhor cartão para comprar hoje: o primeiro como decisão, com a linha do tempo até pagar. */
    .best-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    .best-head h2 {
      margin: 0;
      font-size: 1.75rem;
      color: var(--ion-text-color);
    }
    ion-card-content p.room {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
      white-space: nowrap;
    }
    ion-card-content p.lead {
      margin: 4px 0 0;
      font-size: 0.875rem;
      color: var(--ion-color-medium);
    }
    .timeline {
      margin-top: 20px;
    }
    .closing {
      position: relative;
      height: 16px;
      margin-bottom: 8px;
      font-size: 0.75rem;
      line-height: 16px;
      color: var(--app-text-muted);
    }
    .closing span {
      position: absolute;
      top: 0;
      padding-inline: 6px;
      white-space: nowrap;
    }
    .closing .end {
      border-right: 2px solid var(--ion-text-color);
      transform: translateX(-100%);
    }
    .closing .start {
      border-left: 2px solid var(--ion-text-color);
    }
    .line {
      position: relative;
      height: 4px;
      border-radius: 2px;
      background: var(--ion-color-primary);
    }
    .line .card-mark {
      position: absolute;
      left: -2px;
      top: -4px;
      width: 18px;
      height: 12px;
    }
    .line .due {
      position: absolute;
      right: 0;
      top: -4px;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--app-surface);
      box-shadow: inset 0 0 0 2px var(--ion-color-primary);
    }
    .ends {
      display: flex;
      justify-content: space-between;
      margin-top: 8px;
      font-size: 0.75rem;
      color: var(--app-text-muted);
    }
    .other {
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid var(--app-border);
    }
    .other-head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.95rem;
      color: var(--ion-text-color);
    }
    .other-head span:last-child {
      color: var(--ion-color-medium);
    }
    .other-track {
      height: 4px;
      margin-top: 10px;
      border-radius: 2px;
      background: var(--app-raised);
    }
    .other-track div {
      height: 100%;
      border-radius: 2px;
      background: var(--app-text-muted);
    }
    ion-card-content p.other-meta {
      margin: 8px 0 0;
      font-size: 0.75rem;
      color: var(--app-text-muted);
    }
    /* Faturas do mês. */
    .invoice-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .invoice-head h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 500;
      color: var(--ion-text-color);
    }
    .invoice-head ion-icon {
      font-size: 18px;
      color: var(--app-text-muted);
    }
    ion-card-content p.meta {
      margin: 2px 0 0;
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
    ion-card-content p.invoice-total {
      margin: 12px 0 0;
      font-size: 2rem;
      line-height: 1.1;
      color: var(--ion-text-color);
    }
    ion-card-content p.due {
      margin: 4px 0 16px;
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
    .limit {
      display: flex;
      justify-content: space-between;
      margin: 16px 0 0;
      padding-top: 12px;
      border-top: 1px solid var(--app-border);
      font-size: 0.8125rem;
      color: var(--ion-color-medium);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>
          <span class="brand">
            <img src="icons/icon-192.png" alt="" width="28" height="28" />
            Cabe no Cartão
          </span>
        </ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/inicio/perfil" aria-label="Perfil e ajustes">
            <ion-icon slot="icon-only" name="person-circle-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <div class="heading">
        <p>{{ now | date: "EEEE, d 'de' MMMM" }}</p>
        <h1 class="figure">{{ now | date: 'MMMM' }}</h1>
      </div>

      @if (grandTotal() !== null) {
        <ion-card>
          <ion-card-content>
            <p class="label">Faturas abertas · {{ invoices.value()?.length }} cartões</p>
            <p class="total figure">{{ grandTotal() | currency }}</p>
            @if (budgets(); as budgets) {
              <div class="track">
                <div [style.width.%]="budgets.usedPercent" [class.over]="budgets.remaining <= 0"></div>
              </div>
              @if (budgets.remaining > 0) {
                <p class="room-line">
                  <span class="card-mark" aria-hidden="true"></span>
                  <span>Ainda cabem <strong class="money">{{ budgets.remaining | currency }}</strong> nos tetos</span>
                </p>
              } @else {
                <p class="room-line">Os tetos do mês já foram atingidos</p>
              }
            }
          </ion-card-content>
        </ion-card>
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
            <ion-card-content class="shortcut">
              <ion-icon name="calculator-outline" aria-hidden="true" />
              <div>
                <h2>Cabe no cartão?</h2>
                <p>Simule antes de comprar</p>
              </div>
            </ion-card-content>
          </ion-card>
          <ion-card button class="shortcut-report" routerLink="/inicio/fechamento">
            <ion-card-content class="shortcut">
              <ion-icon name="calendar-outline" aria-hidden="true" />
              <div>
                <h2>Fechamento</h2>
                <p>Como foi {{ lastMonth }}</p>
              </div>
            </ion-card-content>
          </ion-card>
        </div>

        @if (best(); as best) {
          <p class="section-title">Melhor cartão para comprar hoje</p>
          <ion-card>
            <ion-card-content>
              <div class="best-head">
                <h2 class="figure">{{ best.card.cardName }}</h2>
                @if (best.card.room > 0) {
                  <p class="room">
                    <span class="card-mark" aria-hidden="true"></span>
                    <span>cabem <strong class="money">{{ best.card.room | currency }}</strong></span>
                  </p>
                } @else {
                  <p class="room">{{ noRoomReason(best.card) }}</p>
                }
              </div>
              @if (best.card.room > 0) {
                <p class="lead">Comprando hoje, você paga só daqui a {{ daysText(best.card.daysToPay) }}</p>
              }
              <div class="timeline" aria-hidden="true">
                @if (best.closingPercent !== null) {
                  <div class="closing">
                    <span
                      [class.end]="best.closingPercent >= 30"
                      [class.start]="best.closingPercent < 30"
                      [style.left.%]="best.closingPercent"
                      >fecha {{ best.closingDate | date: 'dd/MM' }}</span
                    >
                  </div>
                }
                <div class="line">
                  <span class="card-mark"></span>
                  <span class="due"></span>
                </div>
                <div class="ends">
                  <span>hoje</span>
                  <span>paga {{ best.card.dueDate | date: 'dd/MM' }}</span>
                </div>
              </div>

              @for (card of best.others; track card.cardId) {
                <div class="other">
                  <div class="other-head">
                    <span>{{ card.cardName }}</span>
                    <span class="money">
                      @if (card.room > 0) {
                        cabem {{ card.room | currency }}
                      } @else {
                        {{ noRoomReason(card) }}
                      }
                    </span>
                  </div>
                  <div class="other-track" aria-hidden="true">
                    <div [style.width.%]="daysPercent(card, best.maxDays)"></div>
                  </div>
                  <p class="other-meta">Paga {{ card.dueDate | date: 'dd/MM' }} · {{ daysText(card.daysToPay) }}</p>
                </div>
              }
            </ion-card-content>
          </ion-card>
        }

        <p class="section-title">Faturas do mês</p>
        @for (invoice of invoices.value(); track invoice.cardId) {
          <ion-card button [routerLink]="['/inicio/fatura', invoice.cardId]">
            <ion-card-content>
              <div class="invoice-head">
                <div>
                  <h2>{{ invoice.cardName }}</h2>
                  <p class="meta">
                    Fatura de {{ invoice.statementMonth | statementMonth }} · {{ status[invoice.status].label | lowercase }}
                  </p>
                </div>
                <ion-icon name="chevron-forward" aria-hidden="true" />
              </div>
              <p class="invoice-total figure">{{ invoice.total | currency }}</p>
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
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);
  private visited = false;

  protected readonly status = INVOICE_STATUS;
  protected readonly noRoomReason = noRoomReason;
  /** O mês do fechamento: o que acabou ("novembro"). */
  protected readonly lastMonth = monthOf(addMonths(currentMonth(), -1));
  protected readonly now = new Date();

  constructor() {
    addIcons({
      calculatorOutline,
      calendarOutline,
      cardOutline,
      chevronForward,
      cloudOfflineOutline,
      personCircleOutline,
    });
    // Mudança na política ou nos termos ainda por valer: avisa uma vez, logo depois do login (D-227).
    void inject(LegalNoticeService).showIfPending();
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

  /**
   * O primeiro do ranking em destaque, com a linha do tempo de hoje ao vencimento: onde a fatura
   * fecha (em % do caminho) e os outros cartões comparados pelo prazo.
   */
  protected readonly best = computed(() => {
    const ranking = this.ranking();
    if (!ranking) {
      return null;
    }
    const [card, ...others] = ranking;
    const closingDate = this.invoices.value()?.find((i) => i.cardId === card.cardId)?.closingDate ?? null;
    const closingPercent =
      closingDate && card.daysToPay > 0
        ? Math.min(100, Math.max(0, (daysBetween(today(), closingDate) / card.daysToPay) * 100))
        : null;
    const maxDays = Math.max(1, ...ranking.map((c) => c.daysToPay));
    return { card, others, closingDate, closingPercent, maxDays };
  });

  protected readonly grandTotal = computed(() => {
    const invoices = this.invoices.value();
    return invoices && invoices.length > 1 ? invoices.reduce((sum, i) => sum + i.total, 0) : null;
  });

  /** Os tetos somados dos cartões que têm teto: quanto já foi usado e quanto ainda cabe. */
  protected readonly budgets = computed(() => {
    const budgets = (this.invoices.value() ?? []).flatMap((i) => (i.budget ? [i.budget] : []));
    if (budgets.length === 0) {
      return null;
    }
    const total = budgets.reduce((sum, b) => sum + b.budget, 0);
    const remaining = budgets.reduce((sum, b) => sum + Math.max(0, b.remaining), 0);
    const used = budgets.reduce((sum, b) => sum + (b.budget - b.remaining), 0);
    return { remaining, usedPercent: total > 0 ? Math.min(100, (used / total) * 100) : 100 };
  });

  /** Ciclo de vida do Ionic: roda toda vez que a aba volta a aparecer (o construtor roda só uma vez). */
  ionViewWillEnter(): void {
    if (this.visited) {
      this.invoices.reload();
    }
    this.visited = true;
  }

  protected daysText(days: number): string {
    return days === 1 ? '1 dia' : `${days} dias`;
  }

  /** Comprimento da barra de prazo de um cartão, comparado com o maior prazo. */
  protected daysPercent(card: RankedCard, maxDays: number): number {
    return Math.max(0, (card.daysToPay / maxDays) * 100);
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
