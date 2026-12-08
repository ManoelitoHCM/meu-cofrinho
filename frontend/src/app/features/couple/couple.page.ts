import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Injector, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  RefresherCustomEvent,
  ToggleCustomEvent,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { copyOutline, peopleOutline, swapHorizontalOutline } from 'ionicons/icons';

import { CoupleInviteResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { FeedbackService } from '../../core/ui/feedback.service';
import { reloadAndWait } from '../../core/ui/reload';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { PLAN_SECTIONS, SectionNavComponent } from '../../layout/section-nav.component';
import { CoupleService } from './couple.service';
import { formatInviteCode, isInviteCodeComplete } from './invite-code';

/**
 * Casal (Planejar › Casal): convite por código e o total do mês que cada um escolhe mostrar (D-167, D-168).
 * O parceiro vê só o total; cartões, compras e renda nunca saem da conta de cada um.
 */
@Component({
  selector: 'app-couple',
  imports: [
    SectionNavComponent,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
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
    IonInput,
    IonToggle,
    IonSkeletonText,
    IonSpinner,
    IonText,
  ],
  styles: `
    .intro {
      text-align: center;
      padding: 24px 24px 8px;
    }
    .intro ion-icon {
      font-size: 48px;
    }
    .intro h2 {
      margin: 8px 0 0;
    }
    .invite {
      text-align: center;
      padding: 4px 16px 12px;
    }
    .invite p {
      margin: 4px 0 0;
      font-size: 0.9rem;
    }
    .invite .code {
      font-family: monospace;
      font-size: 2rem;
      font-weight: 600;
      letter-spacing: 0.15em;
      margin: 0;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 0 16px 16px;
    }
    .footnote {
      margin: 0 16px 24px;
      font-size: 0.8rem;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Casal</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <app-section-nav [sections]="sections" current="/planejar/casal" />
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
      } @else if (data.value(); as couple) {
        @if (couple.linked && couple.month) {
          <div class="intro">
            <ion-icon name="people-outline" color="primary" aria-hidden="true" />
            <h2>Você e {{ couple.partnerName }}</h2>
          </div>

          <ion-list inset>
            <ion-list-header><ion-label>{{ couple.month.month | statementMonth }}</ion-label></ion-list-header>
            <ion-item>
              <ion-label>Você</ion-label>
              <ion-note slot="end" class="money">{{ couple.month.myTotal | currency }}</ion-note>
            </ion-item>
            <ion-item>
              <ion-label>{{ couple.partnerName }}</ion-label>
              @if (couple.month.partnerTotal != null) {
                <ion-note slot="end" class="money">{{ couple.month.partnerTotal | currency }}</ion-note>
              } @else {
                <ion-note slot="end">não compartilha</ion-note>
              }
            </ion-item>
            @if (couple.month.coupleTotal != null) {
              <ion-item lines="none">
                <ion-label><strong>Total do casal</strong></ion-label>
                <ion-note slot="end" class="money"><strong>{{ couple.month.coupleTotal | currency }}</strong></ion-note>
              </ion-item>
            }
          </ion-list>

          <ion-list inset>
            <ion-item button lines="none" routerLink="/planejar/casal/acerto">
              <ion-icon slot="start" name="swap-horizontal-outline" color="primary" aria-hidden="true" />
              <ion-label>
                Acerto do mês
                <p>Quem pagou o quê nas contas divididas e quem deve a quem</p>
              </ion-label>
            </ion-item>
          </ion-list>

          <ion-list inset>
            <ion-item lines="none">
              <ion-toggle
                [checked]="couple.sharingMonthlyTotal"
                [disabled]="busy()"
                (ionChange)="toggleSharing($event)"
                justify="space-between"
              >
                Mostrar meu total do mês
              </ion-toggle>
            </ion-item>
          </ion-list>
          <ion-text color="medium">
            <p class="footnote">
              {{ couple.partnerName }} vê só o seu total do mês: as faturas que fecham no mês e as contas pagas fora do
              cartão. Cartões, compras e renda nunca aparecem. O total do casal só aparece para quem vê o total do outro.
              No acerto, cada um vê o total do outro nas categorias do casal.
            </p>
          </ion-text>

          <ion-list inset>
            <ion-item button detail="false" (click)="unlink()" [disabled]="busy()">
              <ion-label color="danger">Desfazer vínculo</ion-label>
            </ion-item>
          </ion-list>
        } @else {
          <div class="intro">
            <ion-icon name="people-outline" color="medium" aria-hidden="true" />
            <ion-text color="medium">
              <p>
                Junte sua conta com a de outra pessoa para ver os gastos do mês dos dois e acertar as contas divididas.
                Cada um escolhe o que mostra; cartões, compras e renda nunca aparecem para o outro.
              </p>
            </ion-text>
          </div>

          <ion-list inset>
            <ion-list-header><ion-label>Convidar</ion-label></ion-list-header>
            @if (newInvite(); as invite) {
              <div class="invite" role="listitem">
                <p class="code">{{ invite.code }}</p>
                <ion-text color="medium">
                  <p>
                    Envie para a outra pessoa. Vale até {{ invite.expiresAt | date: "dd/MM 'às' HH:mm" }} e serve uma vez
                    só.
                  </p>
                </ion-text>
              </div>
            } @else if (couple.inviteExpiresAt) {
              <ion-item lines="none">
                <ion-label class="ion-text-wrap">
                  <p>
                    Há um convite em aberto até {{ couple.inviteExpiresAt | date: "dd/MM 'às' HH:mm" }}. O código só
                    aparece quando é gerado; se não o tiver mais, gere outro.
                  </p>
                </ion-label>
              </ion-item>
            } @else {
              <ion-item lines="none">
                <ion-label class="ion-text-wrap">
                  <p>Gere um código e envie para a outra pessoa digitar no app dela.</p>
                </ion-label>
              </ion-item>
            }
            <div class="actions" role="listitem">
              @if (newInvite(); as invite) {
                <ion-button (click)="copy(invite.code)">
                  <ion-icon slot="start" name="copy-outline" aria-hidden="true" />
                  Copiar código
                </ion-button>
              }
              <ion-button
                [fill]="newInvite() ? 'outline' : 'solid'"
                (click)="createInvite()"
                [disabled]="busy()"
              >
                {{ newInvite() || couple.inviteExpiresAt ? 'Gerar outro código' : 'Gerar código' }}
              </ion-button>
              @if (newInvite() || couple.inviteExpiresAt) {
                <ion-button fill="clear" color="medium" (click)="cancelInvite()" [disabled]="busy()">
                  Cancelar convite
                </ion-button>
              }
            </div>
          </ion-list>

          <ion-list inset>
            <ion-list-header><ion-label>Recebi um código</ion-label></ion-list-header>
            <ion-item lines="none">
              <ion-input
                [formControl]="code"
                label="Código"
                labelPlacement="stacked"
                placeholder="ABCD-EFGH"
                autocapitalize="characters"
                autocomplete="off"
                [spellcheck]="false"
                [maxlength]="9"
                (ionInput)="onCodeInput($event)"
                (keyup.enter)="join()"
              />
            </ion-item>
            <div class="actions" role="listitem">
              <ion-button (click)="join()" [disabled]="busy() || !codeComplete()">
                @if (busy()) {
                  <ion-spinner name="crescent" />
                } @else {
                  Compartilhar
                }
              </ion-button>
            </div>
          </ion-list>
        }
      }
    </ion-content>
  `,
})
export class CouplePage {
  protected readonly sections = PLAN_SECTIONS;

  private readonly service = inject(CoupleService);
  private readonly feedback = inject(FeedbackService);
  private readonly injector = inject(Injector);

  protected readonly data = resource({ loader: () => this.service.get() });
  protected readonly busy = signal(false);
  /** O código recém-gerado: a API não o devolve de novo (guarda só o hash). */
  protected readonly newInvite = signal<CoupleInviteResponse | null>(null);

  protected readonly code = new FormControl('', { nonNullable: true });
  private readonly codeValue = toSignal(this.code.valueChanges, { initialValue: '' });
  protected codeComplete(): boolean {
    return isInviteCodeComplete(this.codeValue());
  }

  constructor() {
    addIcons({ copyOutline, peopleOutline, swapHorizontalOutline });
  }

  protected errorMessage(): string {
    return problemMessage(this.data.error());
  }

  protected async refresh(event: RefresherCustomEvent): Promise<void> {
    await reloadAndWait(this.data, this.injector);
    await event.target.complete();
  }

  /** Máscara: maiúsculas e o traço no meio, como o código aparece para quem o gerou. */
  protected onCodeInput(event: Event): void {
    const input = event.target as HTMLIonInputElement;
    const formatted = formatInviteCode(String(input.value ?? ''));
    input.value = formatted;
    this.code.setValue(formatted);
  }

  protected async createInvite(): Promise<void> {
    await this.feedback.run(this.busy, async () => {
      this.newInvite.set(await this.service.createInvite());
    });
  }

  protected async cancelInvite(): Promise<void> {
    await this.feedback.run(this.busy, async () => {
      await this.service.cancelInvite();
      this.newInvite.set(null);
      this.data.reload();
      await this.feedback.success('Convite cancelado.');
    });
  }

  protected async copy(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      await this.feedback.success('Código copiado.');
    } catch {
      await this.feedback.warn('Não foi possível copiar. Anote o código e envie à mão.');
    }
  }

  protected async join(): Promise<void> {
    if (!this.codeComplete() || this.busy()) {
      return;
    }
    await this.feedback.run(this.busy, async () => {
      const couple = await this.service.join(this.code.value);
      this.data.set(couple);
      this.code.reset();
      await this.feedback.success(`Pronto: você e ${couple.partnerName} estão vinculados.`);
    });
  }

  protected async toggleSharing(event: ToggleCustomEvent): Promise<void> {
    const share = event.detail.checked;
    await this.feedback.run(this.busy, async () => {
      this.data.set(await this.service.updateSharing(share));
    });
    // Se a API recusou, o botão volta para o que está gravado.
    event.target.checked = this.data.value()?.sharingMonthlyTotal ?? false;
  }

  protected async unlink(): Promise<void> {
    const partner = this.data.value()?.partnerName ?? 'a outra pessoa';
    const confirmed = await this.feedback.confirm({
      header: 'Desfazer vínculo?',
      message:
        `Você e ${partner} deixam de ver o total um do outro e as metas de viagem divididas na hora. ` +
        'Os aportes continuam nas metas. Para voltar, é preciso um convite novo.',
      confirmText: 'Desfazer',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    await this.feedback.run(this.busy, async () => {
      await this.service.unlink();
      this.newInvite.set(null);
      this.data.reload();
      await this.feedback.success('Vínculo desfeito.');
    });
  }
}
