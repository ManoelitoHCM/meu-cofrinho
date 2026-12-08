import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSkeletonText,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { documentAttachOutline } from 'ionicons/icons';

import { CardResponse } from '../../core/api/generated/models';
import { problemMessage } from '../../core/api/problem-message';
import { addDays, addMonths } from '../../core/ui/dates';
import { FeedbackService } from '../../core/ui/feedback.service';
import { StatementMonthPipe } from '../../core/ui/statement-month.pipe';
import { PurchaseService } from '../purchases/purchase.service';
import {
  ImportLine,
  PlannedPurchase,
  guessStatementMonth,
  planImport,
  shiftDate,
} from './import-plan';
import { StatementFormatError, decodeStatement, parseStatement } from './statement-parser';

/** Uma fatura tem dezenas de linhas; mais que isso é outro arquivo (extrato do ano, por exemplo). */
const MAX_LINES = 200;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

interface LoadedFile {
  name: string;
  lines: ImportLine[];
  skipped: number;
  invalid: number[];
}

/**
 * Importar a fatura (D-205): lê o CSV ou OFX no aparelho, mostra a prévia e cria só as compras marcadas,
 * uma a uma, pela mesma rota do formulário. Fecha com role 'imported' (data: quantas) ou 'cancel'.
 */
@Component({
  selector: 'app-import-statement',
  imports: [
    CurrencyPipe,
    DatePipe,
    StatementMonthPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSelect,
    IonSelectOption,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonCheckbox,
    IonSkeletonText,
    IonText,
    IonFooter,
  ],
  styles: `
    ion-select,
    .file {
      margin-bottom: 16px;
    }
    .hint {
      margin: 0 0 16px;
      font-size: 0.85rem;
    }
    .summary {
      margin: 0 0 12px;
    }
    ion-list {
      margin: 0 -16px;
    }
    ion-note {
      font-size: 0.95rem;
      color: var(--ion-text-color, #000);
    }
    .warn {
      color: var(--ion-color-warning-shade);
    }
    .error {
      color: var(--ion-color-danger);
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button (click)="close()" [disabled]="busy()">{{
            importedCount() ? 'Fechar' : 'Cancelar'
          }}</ion-button>
        </ion-buttons>
        <ion-title>Importar fatura</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-select
        label="Cartão"
        labelPlacement="stacked"
        fill="outline"
        interface="popover"
        placeholder="Escolha o cartão"
        [value]="cardId()"
        [disabled]="busy()"
        (ionChange)="cardId.set($event.detail.value)"
      >
        @for (card of cards(); track card.id) {
          <ion-select-option [value]="card.id">{{ card.name }}</ion-select-option>
        }
      </ion-select>

      <input #file type="file" accept=".csv,.ofx,.txt,text/csv" hidden (change)="onFile($event)" />
      <ion-button
        class="file"
        expand="block"
        fill="outline"
        (click)="file.click()"
        [disabled]="busy()"
      >
        <ion-icon slot="start" name="document-attach-outline" aria-hidden="true" />
        {{ loaded() ? 'Trocar arquivo' : 'Escolher arquivo' }}
      </ion-button>

      @if (readError(); as message) {
        <ion-text color="danger"
          ><p class="hint">{{ message }}</p></ion-text
        >
      }

      @if (loaded(); as loaded) {
        <p class="summary">
          <strong>{{ loaded.name }}</strong>: {{ summary(loaded) }}
        </p>
        @if (cardId() && monthOptions().length) {
          <ion-select
            label="Fatura de"
            labelPlacement="stacked"
            fill="outline"
            interface="popover"
            [value]="statementMonth()"
            [disabled]="busy()"
            (ionChange)="statementMonth.set($event.detail.value)"
          >
            @for (month of monthOptions(); track month) {
              <ion-select-option [value]="month">{{ month | statementMonth }}</ion-select-option>
            }
          </ion-select>
          <ion-text color="medium">
            <p class="hint">
              A parcela que a fatura traz ("2/10") entra neste mês; as outras vão para os meses
              antes e depois. Compras iguais às que já estão no cartão começam desmarcadas.
            </p>
          </ion-text>
        } @else if (!cardId()) {
          <ion-text color="medium"><p class="hint">Escolha o cartão desta fatura.</p></ion-text>
        }
      } @else {
        <ion-text color="medium">
          <p class="hint">
            Baixe a fatura em CSV ou OFX no app ou no site do banco. O arquivo é lido aqui no
            aparelho; só as compras que você confirmar vão para a sua conta.
          </p>
        </ion-text>
      }

      @if (existing.error()) {
        <div class="ion-text-center">
          <ion-text color="danger"
            ><p>{{ existingError() }}</p></ion-text
          >
          <ion-button fill="outline" (click)="existing.reload()">Tentar de novo</ion-button>
        </div>
      } @else if (existing.isLoading()) {
        <ion-skeleton-text animated style="width: 100%" />
        <ion-skeleton-text animated style="width: 80%" />
      } @else if (plan(); as plan) {
        <ion-list>
          @for (item of plan; track item.line.key) {
            <ion-item>
              <ion-checkbox
                slot="start"
                [checked]="isSelected(item)"
                [disabled]="!!item.problem || busy()"
                (ionChange)="toggle(item, $event.detail.checked)"
                [attr.aria-label]="item.line.description"
              />
              <ion-label>
                {{ item.line.description }}
                <p>{{ item.line.date | date: 'dd/MM/yy' }} · {{ installmentText(item) }}</p>
                @if (failures()[item.line.key]; as failure) {
                  <p class="error">{{ failure }}</p>
                } @else if (item.problem) {
                  <p class="error">{{ item.problem }}</p>
                } @else if (item.duplicate) {
                  <p class="warn">Parece já lançada</p>
                }
              </ion-label>
              <ion-note slot="end" class="money">{{ item.line.amount | currency }}</ion-note>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>

    @if (plan()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button
            expand="block"
            (click)="import()"
            [disabled]="busy() || chosen().length === 0"
          >
            @if (busy()) {
              Importando {{ progress() }} de {{ importing() }}…
            } @else {
              Importar {{ chosen().length }} {{ chosen().length === 1 ? 'compra' : 'compras' }}
            }
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
})
export class ImportStatementModal implements OnInit {
  readonly cards = input.required<CardResponse[]>();

  private readonly purchases = inject(PurchaseService);
  private readonly modalController = inject(ModalController);
  private readonly feedback = inject(FeedbackService);

  protected readonly cardId = signal<string | null>(null);
  protected readonly loaded = signal<LoadedFile | null>(null);
  protected readonly readError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly progress = signal(0);
  protected readonly importing = signal(0);
  protected readonly importedCount = signal(0);
  /** O que a pessoa marcou ou desmarcou; o resto segue o padrão (marcada, a não ser que pareça repetida). */
  private readonly choices = signal<Record<string, boolean>>({});
  protected readonly failures = signal<Record<string, string>>({});
  private readonly imported = signal<ReadonlySet<string>>(new Set());

  private readonly card = computed(
    () => this.cards().find((card) => card.id === this.cardId()) ?? null,
  );
  private readonly guessedMonth = computed(() => {
    const card = this.card();
    const loaded = this.loaded();
    return card && loaded ? guessStatementMonth(loaded.lines, card) : null;
  });
  /** Começa na fatura que o arquivo parece ser; a pessoa pode trocar. */
  protected readonly statementMonth = linkedSignal(() => this.guessedMonth());
  protected readonly monthOptions = computed(() => {
    const guessed = this.guessedMonth();
    return guessed ? [-2, -1, 0, 1].map((offset) => addMonths(guessed, offset)) : [];
  });

  /** As compras do cartão desde antes da linha mais antiga, para reconhecer as que já estão no app. */
  protected readonly existing = resource({
    params: () => {
      const cardId = this.cardId();
      const loaded = this.loaded();
      return cardId && loaded ? { cardId, since: earliestPurchaseDate(loaded.lines) } : undefined;
    },
    loader: ({ params }) => this.purchases.listSince(params.cardId, params.since),
  });

  protected readonly plan = computed<PlannedPurchase[] | null>(() => {
    const card = this.card();
    const loaded = this.loaded();
    const month = this.statementMonth();
    if (!card || !loaded || !month || !this.existing.hasValue()) {
      return null;
    }
    const pending = loaded.lines.filter((line) => !this.imported().has(line.key));
    return planImport(pending, card, month, this.existing.value());
  });
  protected readonly chosen = computed(() =>
    (this.plan() ?? []).filter((item) => this.isSelected(item)),
  );

  constructor() {
    addIcons({ documentAttachOutline });
  }

  ngOnInit(): void {
    if (this.cards().length === 1) {
      this.cardId.set(this.cards()[0].id);
    }
  }

  protected isSelected(item: PlannedPurchase): boolean {
    return !item.problem && (this.choices()[item.line.key] ?? !item.duplicate);
  }

  protected toggle(item: PlannedPurchase, checked: boolean): void {
    this.choices.update((choices) => ({ ...choices, [item.line.key]: checked }));
  }

  protected summary(loaded: LoadedFile): string {
    const parts = [`${loaded.lines.length} ${loaded.lines.length === 1 ? 'compra' : 'compras'}`];
    if (loaded.skipped) {
      parts.push(
        `${loaded.skipped} ${loaded.skipped === 1 ? 'linha ignorada' : 'linhas ignoradas'} (pagamentos e estornos)`,
      );
    }
    const invalid = loaded.invalid.length;
    if (invalid) {
      parts.push(
        `${invalid} ${invalid === 1 ? 'linha' : 'linhas'} sem data ou valor (${loaded.invalid.slice(0, 5).join(', ')})`,
      );
    }
    return parts.join(' · ');
  }

  protected installmentText(item: PlannedPurchase): string {
    const installment = item.line.installment;
    return installment ? `parcela ${installment.current} de ${installment.total}` : 'à vista';
  }

  protected existingError(): string {
    return problemMessage(this.existing.error());
  }

  protected async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.loaded.set(null);
    this.choices.set({});
    this.failures.set({});
    this.imported.set(new Set());
    if (file.size > MAX_FILE_BYTES) {
      this.readError.set('Arquivo grande demais para uma fatura. Exporte só a fatura do mês.');
      return;
    }
    try {
      const statement = parseStatement(decodeStatement(await file.arrayBuffer()));
      if (statement.lines.length > MAX_LINES) {
        this.readError.set(
          `O arquivo tem mais de ${MAX_LINES} compras. Importe uma fatura por vez.`,
        );
        return;
      }
      this.readError.set(null);
      this.loaded.set({
        name: file.name,
        lines: statement.lines.map((line) => ({ ...line, key: crypto.randomUUID() })),
        skipped: statement.skipped,
        invalid: statement.invalid,
      });
    } catch (error) {
      this.readError.set(
        error instanceof StatementFormatError
          ? error.message
          : 'Não foi possível ler o arquivo. Ele é um CSV ou OFX?',
      );
    }
  }

  /**
   * Cria as compras uma a uma, cada uma com a sua chave de idempotência: se a rede cair no meio e a
   * pessoa tentar de novo, as que já foram não se repetem. As que deram erro ficam na lista com o motivo.
   */
  protected async import(): Promise<void> {
    const cardId = this.cardId();
    const items = this.chosen();
    if (!cardId || items.length === 0 || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.importing.set(items.length);
    this.failures.set({});
    let done = 0;
    try {
      for (const [index, item] of items.entries()) {
        this.progress.set(index + 1);
        try {
          await this.purchases.create({ cardId, ...item.request }, item.line.key);
          this.imported.update((keys) => new Set(keys).add(item.line.key));
          done++;
        } catch (error) {
          this.failures.update((failures) => ({
            ...failures,
            [item.line.key]: problemMessage(error),
          }));
        }
      }
    } finally {
      this.busy.set(false);
      this.importedCount.update((count) => count + done);
    }
    if (done === items.length) {
      await this.modalController.dismiss(this.importedCount(), 'imported');
    } else {
      await this.feedback.warn(
        `${done} de ${items.length} importadas. As outras continuam na lista com o motivo; tente de novo.`,
      );
    }
  }

  protected close(): Promise<boolean> {
    const count = this.importedCount();
    return this.modalController.dismiss(count, count > 0 ? 'imported' : 'cancel');
  }
}

/**
 * A data mais antiga em que uma compra do arquivo pode cair (a parcela "3/10" pode voltar meses), com
 * folga de 40 dias para o fechamento.
 */
function earliestPurchaseDate(lines: ImportLine[]): string {
  const dates = lines.map((line) => shiftDate(line.date, -((line.installment?.current ?? 1) - 1)));
  return addDays(
    dates.reduce((min, date) => (date < min ? date : min)),
    -40,
  );
}
