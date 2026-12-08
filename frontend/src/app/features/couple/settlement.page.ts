import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  ToggleCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward, logoWhatsapp, pricetagsOutline } from 'ionicons/icons';

import { CoupleResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { shareText } from '../../core/native/share-text';
import { addMonths, currentMonth } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { CoupleService } from './couple.service';
import { balanceHeadline, settlementText, splitLabel } from './settlement';

const MONTH_FORMAT = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Acerto do casal (Planejar › Casal › Acerto, D-203): quanto cada um pagou nas próprias categorias
 * "do casal" no mês, quanto cabe a cada um e quem deve a quem. Divide meio a meio ou pela renda,
 * quando os dois aceitam (D-204). Do parceiro, aparece só o total.
 */
@Component({
  selector: 'app-settlement',
  imports: [
    CurrencyPipe,
    RouterLink,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonToggle,
    IonSkeletonText,
    IonText,
    IonFooter,
  ],
  styles: `
    .months {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px;
    }
    .months strong {
      display: inline-block;
    }
    .months strong::first-letter {
      text-transform: uppercase;
    }
    .summary {
      margin: 0 16px 8px;
      padding: 20px;
      border-radius: var(--app-radius);
      background: var(--app-surface);
      box-shadow: var(--app-shadow);
      border: 1px solid var(--app-card-border);
    }
    .summary h2 {
      margin: 0;
      font-family: var(--app-font-display);
      font-size: 1.4rem;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }
    .summary p {
      margin: 6px 0 0;
      color: var(--ion-color-medium);
    }
    .summary ion-button {
      margin: 12px 0 0;
    }
    ion-note {
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
    .footnote {
      margin: 0 16px 24px;
      font-size: 0.8rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/planejar/casal" text="Casal" />
        </ion-buttons>
        <ion-title>Acerto do mês</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (!validMonth()) {
        <div class="empty-state"><p>Mês inválido.</p></div>
      } @else {
        <div class="months">
          <ion-button fill="clear" (click)="goTo(-1)" aria-label="Mês anterior">
            <ion-icon slot="icon-only" name="chevron-back" aria-hidden="true" />
          </ion-button>
          <strong>{{ selectedMonth() | statementMonth }}</strong>
          <ion-button
            fill="clear"
            (click)="goTo(1)"
            [disabled]="selectedMonth() >= thisMonth"
            aria-label="Próximo mês"
          >
            <ion-icon slot="icon-only" name="chevron-forward" aria-hidden="true" />
          </ion-button>
        </div>

        @if (settlement.value(); as s) {
          <div class="summary">
            @if (s.balance != null) {
              <h2>{{ headline(s) }}</h2>
              <p>
                {{ split(s) }}{{ selectedMonth() === thisMonth ? ' · o mês ainda não fechou' : '' }}
              </p>
            } @else if (!s.myCategoriesChosen) {
              <h2>Escolha o que vocês dividem</h2>
              <p>
                Marque como "do casal" as suas categorias de gastos divididos, como Mercado e Casa.
                O que você gastar nelas entra no acerto.
              </p>
              <ion-button size="small" routerLink="/inicio/perfil/categorias">
                <ion-icon slot="start" name="pricetags-outline" aria-hidden="true" />
                Escolher categorias
              </ion-button>
            } @else {
              <h2>Falta {{ s.partnerName }}</h2>
              <p>
                O acerto aparece quando {{ s.partnerName }} marcar as categorias do casal no app
                dele (Perfil › Categorias).
              </p>
            }
          </div>

          <ion-list inset>
            <ion-list-header>Quem pagou</ion-list-header>
            <ion-item>
              <ion-label>Você</ion-label>
              <ion-note slot="end" class="money">{{ s.myPaid | currency }}</ion-note>
            </ion-item>
            <ion-item>
              <ion-label>{{ s.partnerName }}</ion-label>
              @if (s.partnerPaid != null) {
                <ion-note slot="end" class="money">{{ s.partnerPaid | currency }}</ion-note>
              } @else {
                <ion-note slot="end" color="medium">sem categorias do casal</ion-note>
              }
            </ion-item>
            @if (s.myPart != null && s.partnerPart != null) {
              <ion-item>
                <ion-label>Sua parte</ion-label>
                <ion-note slot="end" class="money">{{ s.myPart | currency }}</ion-note>
              </ion-item>
              <ion-item lines="none">
                <ion-label>Parte de {{ s.partnerName }}</ion-label>
                <ion-note slot="end" class="money">{{ s.partnerPart | currency }}</ion-note>
              </ion-item>
            }
          </ion-list>

          @if (s.myCategories.length) {
            <ion-list inset>
              <ion-list-header>Suas categorias do casal</ion-list-header>
              @for (category of s.myCategories; track category.categoryId) {
                <ion-item>
                  <ion-label>{{ category.name }}</ion-label>
                  <ion-note slot="end" class="money">{{ category.total | currency }}</ion-note>
                </ion-item>
              }
              <ion-item button lines="none" routerLink="/inicio/perfil/categorias">
                <ion-label color="primary">Escolher categorias</ion-label>
              </ion-item>
            </ion-list>
          }

          @if (couple.value(); as c) {
            <ion-list inset>
              <ion-item lines="none">
                <ion-toggle
                  [checked]="c.sharingIncome"
                  [disabled]="busy()"
                  (ionChange)="toggleIncome($event)"
                  justify="space-between"
                >
                  Dividir pela renda
                </ion-toggle>
              </ion-item>
            </ion-list>
            <ion-text color="medium">
              <p class="footnote">
                {{ incomeStatus(c, s.incomeSplitAgreed, s.byIncome) }} Vale também para as metas de
                viagem divididas. A porcentagem de cada um aparece para os dois e, junto com a
                própria renda, deixa o outro calcular a sua. {{ s.partnerName }} vê o total das suas
                categorias do casal, nunca as compras.
              </p>
            </ion-text>
          }
        } @else if (settlement.error()) {
          <div class="ion-padding ion-text-center">
            <ion-text color="danger"
              ><p>{{ errorMessage() }}</p></ion-text
            >
            <ion-button fill="outline" (click)="settlement.reload()">Tentar de novo</ion-button>
          </div>
        } @else {
          <div class="ion-padding">
            <ion-skeleton-text animated style="width: 60%; height: 28px" />
            <ion-skeleton-text animated style="width: 100%" />
            <ion-skeleton-text animated style="width: 100%" />
          </div>
        }
      }
    </ion-content>

    @if (settlement.value()?.balance != null) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" (click)="share()">
            <ion-icon slot="start" name="logo-whatsapp" aria-hidden="true" />
            Enviar pelo WhatsApp
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class SettlementPage {
  /** Vem da rota /planejar/casal/acerto/:month; sem ele, o mês atual. */
  readonly month = input<string>();

  private readonly router = inject(Router);
  private readonly service = inject(CoupleService);
  private readonly feedback = inject(FeedbackService);

  protected readonly thisMonth = currentMonth();
  protected readonly headline = balanceHeadline;
  protected readonly split = splitLabel;
  protected readonly busy = signal(false);
  protected readonly selectedMonth = computed(() => this.month() ?? this.thisMonth);
  protected readonly validMonth = computed(() => MONTH_FORMAT.test(this.selectedMonth()));

  protected readonly settlement = resource({
    params: () => (this.validMonth() ? { month: this.selectedMonth() } : undefined),
    loader: ({ params }) => this.service.settlement(params.month),
  });
  protected readonly couple = resource({ loader: () => this.service.get() });

  constructor() {
    addIcons({ chevronBack, chevronForward, logoWhatsapp, pricetagsOutline });
  }

  /** Troca o mês na própria URL (replaceUrl): o voltar continua levando para o Casal. */
  protected goTo(offset: number): void {
    void this.router.navigate(['/planejar/casal/acerto', addMonths(this.selectedMonth(), offset)], {
      replaceUrl: true,
    });
  }

  /** Em que pé está o aceite dos dois, numa frase. */
  protected incomeStatus(couple: CoupleResponse, agreed: boolean, byIncome: boolean): string {
    if (agreed) {
      return byIncome
        ? 'Os dois aceitaram: a divisão segue a renda líquida de cada um no mês.'
        : 'Os dois aceitaram, mas falta a renda do mês de um de vocês no Planejamento: ficou meio a meio.';
    }
    if (couple.sharingIncome) {
      return `Você aceitou; falta ${couple.partnerName} aceitar também. Até lá, meio a meio.`;
    }
    if (couple.partnerSharingIncome) {
      return `${couple.partnerName} aceitou dividir pela renda; falta você.`;
    }
    return 'Só vale quando os dois ligam. Sem isso, meio a meio.';
  }

  protected async toggleIncome(event: ToggleCustomEvent): Promise<void> {
    const share = event.detail.checked;
    await this.feedback.run(this.busy, async () => {
      this.couple.set(await this.service.updateIncomeSplit(share));
      this.settlement.reload();
    });
    // Se a API recusou, o botão volta para o que está gravado.
    event.target.checked = this.couple.value()?.sharingIncome ?? false;
  }

  protected async share(): Promise<void> {
    const settlement = this.settlement.value();
    if (!settlement) {
      return;
    }
    try {
      await shareText(settlementText(settlement));
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  protected errorMessage(): string {
    return problemMessage(this.settlement.error());
  }
}
