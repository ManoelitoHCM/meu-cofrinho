import { CurrencyPipe } from '@angular/common';
import { Component, Injector, computed, inject, resource } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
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
import { add } from 'ionicons/icons';

import { FixedExpenseResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { CARD_SECTIONS, SectionNavComponent } from '../../layout/section-nav.component';
import { CardService } from '../cards/card.service';
import { CategoryService } from '../categories/category.service';
import { FixedExpenseFormModal } from './fixed-expense-form.modal';
import { describeSchedule, isEnded } from './fixed-expense-schedule';
import { FixedExpenseService } from './fixed-expense.service';

/**
 * Contas fixas (Cartões › Contas fixas). As ativas ficam em cima, com o total mensal;
 * as encerradas, embaixo. Pagas no cartão entram na fatura dele; as outras, só na projeção.
 */
@Component({
  selector: 'app-fixed-expenses',
  imports: [
    SectionNavComponent,
    CurrencyPipe,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    IonText,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Contas fixas</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="open()" aria-label="Nova conta fixa">
            <ion-icon slot="icon-only" name="add" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <app-section-nav [sections]="sections" current="/cartoes/contas-fixas" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (data.isLoading() && !data.hasValue()) {
        <ion-list inset>
          @for (i of [1, 2, 3]; track i) {
            <ion-item><ion-skeleton-text animated style="width: 70%" /></ion-item>
          }
        </ion-list>
      } @else if (data.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="data.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (data.value()?.expenses?.length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium">
            <p>Nenhuma conta fixa. Cadastre o que se repete: aluguel, internet, streaming, IPVA.</p>
          </ion-text>
          <ion-button (click)="open()">Cadastrar conta</ion-button>
        </div>
      } @else {
        <ion-list inset>
          <ion-list-header>
            <ion-label>Ativas · <span class="money">{{ monthlyTotal() | currency }}</span> por mês</ion-label>
          </ion-list-header>
          @for (expense of active(); track expense.id) {
            <ion-item button (click)="open(expense)">
              <ion-label>
                <h2>{{ expense.name }}</h2>
                <p>{{ schedule(expense) }} · {{ paymentLabel(expense) }}</p>
                @if (expense.startMonth > thisMonth) {
                  <p>Começa em {{ expense.startMonth | statementMonth }}</p>
                } @else if (expense.endMonth) {
                  <p>Até {{ expense.endMonth | statementMonth }}</p>
                }
              </ion-label>
              <ion-note slot="end" class="money">{{ expense.amount | currency }}</ion-note>
            </ion-item>
          }
        </ion-list>

        @if (ended().length) {
          <ion-list inset>
            <ion-list-header><ion-label>Encerradas</ion-label></ion-list-header>
            @for (expense of ended(); track expense.id) {
              <ion-item button (click)="open(expense)">
                <ion-label color="medium">
                  <h2>{{ expense.name }}</h2>
                  <p>Encerrada em {{ expense.endMonth | statementMonth }}</p>
                </ion-label>
                <ion-note slot="end" class="money">{{ expense.amount | currency }}</ion-note>
              </ion-item>
            }
          </ion-list>
        }
      }
    </ion-content>
  `,
})
export class FixedExpensesPage {
  protected readonly sections = CARD_SECTIONS;

  private readonly service = inject(FixedExpenseService);
  private readonly cardService = inject(CardService);
  private readonly categoryService = inject(CategoryService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);

  protected readonly thisMonth = currentMonth();

  /** As três listas juntas: o formulário precisa de cartões e categorias para os selects. */
  protected readonly data = resource({
    loader: async () => {
      const [expenses, cards, categories] = await Promise.all([
        this.service.list(),
        this.cardService.list(),
        this.categoryService.list(),
      ]);
      return { expenses, cards, categories };
    },
  });

  protected readonly active = computed(
    () => this.data.value()?.expenses.filter((e) => !isEnded(e, this.thisMonth)) ?? [],
  );
  protected readonly ended = computed(
    () => this.data.value()?.expenses.filter((e) => isEnded(e, this.thisMonth)) ?? [],
  );
  /** Só as mensais já em vigor: anuais não pesam todo mês. */
  protected readonly monthlyTotal = computed(() =>
    this.active()
      .filter((e) => e.frequency === 'MONTHLY' && e.startMonth <= this.thisMonth)
      .reduce((sum, e) => sum + e.amount, 0),
  );
  private readonly cardNames = computed(() => new Map(this.data.value()?.cards.map((c) => [c.id, c.name])));

  protected schedule(expense: FixedExpenseResponse): string {
    return describeSchedule(expense);
  }

  protected paymentLabel(expense: FixedExpenseResponse): string {
    return expense.cardId ? `cartão ${this.cardNames().get(expense.cardId) ?? ''}` : 'fora do cartão';
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.data, this.injector);
    await event.target.complete();
  }

  protected async open(expense?: FixedExpenseResponse): Promise<void> {
    const modal = await this.modals.create({
      component: FixedExpenseFormModal,
      componentProps: {
        expense,
        cards: this.data.value()?.cards ?? [],
        categories: this.data.value()?.categories ?? [],
      },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Conta salva.' : 'Conta apagada.');
      this.data.reload();
    }
  }
}
