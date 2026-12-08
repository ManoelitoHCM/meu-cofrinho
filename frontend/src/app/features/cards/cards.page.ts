import { CurrencyPipe } from '@angular/common';
import { Component, Injector, inject, resource } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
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
import { add, cardOutline } from 'ionicons/icons';

import { CardResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { CARD_SECTIONS, SectionNavComponent } from '../../layout/section-nav.component';
import { RemindersService } from '../reminders/reminders.service';
import { CARD_BRANDS } from './card-brand';
import { CardFormModal } from './card-form.modal';
import { CardService } from './card.service';

/**
 * Lista de cartões. Tocar num cartão abre a edição; o + cria um novo.
 * resource() guarda o estado da carga (carregando, erro, valor) e o reload() busca de novo.
 */
@Component({
  selector: 'app-cards',
  imports: [
    SectionNavComponent,
    CurrencyPipe,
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
    IonItem,
    IonLabel,
    IonNote,
    IonSkeletonText,
    IonText,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Cartões</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="open()" aria-label="Novo cartão">
            <ion-icon slot="icon-only" name="add" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <app-section-nav [sections]="sections" current="/cartoes" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (cards.isLoading() && !cards.hasValue()) {
        <ion-list inset>
          @for (i of [1, 2]; track i) {
            <ion-item>
              <ion-label>
                <h2><ion-skeleton-text animated style="width: 50%" /></h2>
                <p><ion-skeleton-text animated style="width: 80%" /></p>
              </ion-label>
            </ion-item>
          }
        </ion-list>
      } @else if (cards.error()) {
        <div class="ion-padding ion-text-center">
          <ion-text color="danger"><p>{{ errorMessage() }}</p></ion-text>
          <ion-button fill="outline" (click)="cards.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (cards.value()?.length === 0) {
        <div class="ion-padding ion-text-center">
          <ion-text color="medium">
            <p>Nenhum cartão ainda. Cadastre o primeiro para começar a lançar compras.</p>
          </ion-text>
          <ion-button (click)="open()">Cadastrar cartão</ion-button>
        </div>
      } @else {
        <ion-list inset>
          @for (card of cards.value(); track card.id) {
            <ion-item button (click)="open(card)">
              <ion-icon slot="start" name="card-outline" color="primary" aria-hidden="true" />
              <ion-label>
                <h2>{{ card.name }}</h2>
                <p>{{ brands[card.brand] }} · vence dia {{ card.dueDay }} · fecha {{ card.closingDaysBeforeDue }} dias antes</p>
                @if (card.monthlyBudget) {
                  <p>Teto: <span class="money">{{ card.monthlyBudget | currency }}</span></p>
                }
              </ion-label>
              <ion-note slot="end" class="money">{{ card.creditLimit | currency }}</ion-note>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class CardsPage {
  protected readonly sections = CARD_SECTIONS;

  private readonly service = inject(CardService);
  private readonly modals = inject(ModalController);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);
  private readonly reminders = inject(RemindersService);

  protected readonly brands = CARD_BRANDS;
  protected readonly cards = resource({ loader: () => this.service.list() });

  constructor() {
    addIcons({ add, cardOutline });
  }

  protected errorMessage(): string {
    return problemMessage(this.cards.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.cards, this.injector);
    await event.target.complete();
  }

  protected async open(card?: CardResponse): Promise<void> {
    const modal = await this.modals.create({ component: CardFormModal, componentProps: { card } });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if (role === 'saved' || role === 'deleted') {
      await this.feedback.success(role === 'saved' ? 'Cartão salvo.' : 'Cartão apagado.');
      this.cards.reload();
      // Fechamento e vencimento podem ter mudado (D-201).
      void this.reminders.sync().catch(() => undefined);
    }
  }
}
