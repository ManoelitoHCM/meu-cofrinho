import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline } from 'ionicons/icons';
import { map, startWith } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { today } from '../../core/ui/dates';
import { CardCycle, rankByDaysToPay } from './best-day';

const MAX_CARDS = 5;

export type CardForm = FormGroup<{
  name: FormControl<string>;
  dueDay: FormControl<number | null>;
  closingDaysBeforeDue: FormControl<number | null>;
}>;

export function cardForm(dueDay: number | null = null): CardForm {
  return new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    dueDay: new FormControl<number | null>(dueDay, [
      Validators.required,
      Validators.min(1),
      Validators.max(31),
    ]),
    closingDaysBeforeDue: new FormControl<number | null>(7, [
      Validators.required,
      Validators.min(1),
      Validators.max(15),
    ]),
  });
}

/** Os cartões preenchidos e válidos; o nome vazio vira "Cartão 1", "Cartão 2"... */
export function validCards(forms: CardForm[]): CardCycle[] {
  return forms.flatMap((form, index) => {
    if (form.invalid) return [];
    const { name, dueDay, closingDaysBeforeDue } = form.getRawValue();
    return [
      {
        name: name.trim() || `Cartão ${index + 1}`,
        // O ion-input type="number" pode devolver texto
        dueDay: Number(dueDay),
        closingDaysBeforeDue: Number(closingDaysBeforeDue),
      },
    ];
  });
}

/**
 * Calculadora pública do melhor dia de compra (D-212): sem login, com os cartões digitados na hora
 * e nada enviado à API. É a porta de entrada pela busca: quem acha a calculadora conhece o app.
 */
@Component({
  selector: 'app-best-day',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonButton,
    IonIcon,
  ],
  styleUrl: './tool-page.scss',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="Voltar" />
        </ion-buttons>
        <ion-title>Melhor dia de compra</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <article class="tool">
        <h1>Melhor dia para comprar no cartão</h1>
        <p class="lead">
          Informe o vencimento de cada cartão e quantos dias antes a fatura fecha. A calculadora
          mostra qual cartão dá mais prazo para pagar uma compra feita hoje e o melhor dia de compra
          de cada um.
        </p>

        <form [formGroup]="form">
          <div formArrayName="cards">
            @for (card of cards.controls; track card; let i = $index) {
              <section class="card" [formGroupName]="i">
                <header>
                  <span>Cartão {{ i + 1 }}</span>
                  @if (cards.length > 1) {
                    <ion-button
                      fill="clear"
                      size="small"
                      color="medium"
                      (click)="remove(i)"
                      aria-label="Tirar este cartão"
                    >
                      <ion-icon slot="icon-only" name="close-outline" aria-hidden="true" />
                    </ion-button>
                  }
                </header>
                <ion-input
                  formControlName="name"
                  label="Nome (opcional)"
                  labelPlacement="stacked"
                  fill="outline"
                  placeholder="Ex.: Nubank"
                  [maxlength]="30"
                />
                <div class="row">
                  <ion-input
                    formControlName="dueDay"
                    label="Vence no dia"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    errorText="De 1 a 31."
                  />
                  <ion-input
                    formControlName="closingDaysBeforeDue"
                    label="Fecha (dias antes)"
                    labelPlacement="stacked"
                    fill="outline"
                    type="number"
                    inputmode="numeric"
                    errorText="De 1 a 15."
                  />
                </div>
              </section>
            }
          </div>
          <p class="hint">
            Nubank, Santander e C6 fecham 7 dias antes do vencimento; Itaú, 8; outros, até 10.
          </p>
          @if (cards.length < maxCards) {
            <ion-button fill="clear" (click)="add()">
              <ion-icon slot="start" name="add-outline" aria-hidden="true" />
              Adicionar cartão
            </ion-button>
          }
        </form>

        <h2 class="section-title">Comprando hoje, {{ todayDate | date: "d 'de' MMMM" }}</h2>
        @if (ranking().length > 0) {
          <ion-list inset>
            @for (card of ranking(); track $index; let first = $first) {
              <ion-item [class.best]="first && ranking().length > 1" lines="full">
                <ion-label>
                  <h3>{{ card.name }}</h3>
                  <p>Paga em {{ card.dueDate | date: 'dd/MM' }}</p>
                  <p>
                    @if (card.bestDay === todayDate) {
                      Hoje é o melhor dia de compra
                    } @else {
                      Melhor dia: {{ card.bestDay | date: 'dd/MM' }}
                    }
                  </p>
                </ion-label>
                <span slot="end" class="days">{{ card.daysToPay }} dias</span>
              </ion-item>
            }
          </ion-list>
        } @else {
          <p class="hint">
            Preencha o vencimento e o fechamento de um cartão para ver o resultado.
          </p>
        }

        <h2>Como funciona o melhor dia de compra</h2>
        <p>
          A fatura do cartão fecha alguns dias antes do vencimento. A partir do fechamento, a compra
          já entra na fatura seguinte e o prazo para pagar chega a uns 40 dias: esse é o melhor dia
          de compra. Na véspera é o contrário: a compra entra na fatura que vence em poucos dias.
        </p>
        <p>
          Com mais de um cartão, usar a cada dia o que está mais longe do vencimento dá mais prazo
          para pagar, sem juros.
        </p>

        <h2>Perguntas frequentes</h2>
        <h3>Onde vejo quantos dias antes a fatura fecha?</h3>
        <p>
          No app do banco ou na fatura. Muitos bancos mostram o "melhor dia de compra": conte os
          dias dele até o vencimento. Vence no dia 15 e o melhor dia é 8? A fatura fecha 7 dias
          antes.
        </p>
        <h3>O fechamento muda de um mês para o outro?</h3>
        <p>
          Pode mudar um ou dois dias: a maioria dos bancos fecha um número fixo de dias antes do
          vencimento, e os meses têm tamanhos diferentes. A calculadora já conta isso.
        </p>
        <h3>Parcelar também segue o melhor dia?</h3>
        <p>
          Sim. A primeira parcela entra na fatura do dia da compra, e as outras nas faturas dos
          meses seguintes. Comprar no melhor dia empurra todas as parcelas um mês para a frente.
        </p>

        <section class="cta">
          <p>
            Com o Cabe no Cartão, você cadastra os cartões uma vez e vê todo dia qual usar, quanto ainda
            cabe no teto de cada um e as próximas faturas, com as parcelas.
          </p>
          @if (loggedIn()) {
            <ion-button routerLink="/inicio">Abrir o app</ion-button>
          } @else {
            <ion-button routerLink="/cadastro">Criar conta grátis</ion-button>
          }
        </section>

        <footer>
          <p>
            Vai parcelar? Veja em qual fatura cai cada parcela no
            <a routerLink="/simulador-de-compra-parcelada">simulador de compra parcelada</a>.
          </p>
          <p>
            Guia:
            <a routerLink="/como-controlar-compras-parceladas"
              >como controlar compras parceladas no cartão</a
            >.
          </p>
          <p>
            Os dados digitados aqui não saem do seu aparelho.
            <a routerLink="/privacidade">Privacidade</a> · <a routerLink="/termos">Termos de uso</a>
          </p>
        </footer>
      </article>
    </ion-content>
  `,
})
export class BestDayPage {
  private readonly auth = inject(AuthService);

  protected readonly maxCards = MAX_CARDS;
  protected readonly todayDate = today();
  protected readonly loggedIn = this.auth.isAuthenticated;
  protected readonly backHref = computed(() =>
    this.auth.isAuthenticated() ? '/inicio' : '/login',
  );

  // Um cartão de exemplo já preenchido: o resultado aparece antes de digitar qualquer coisa
  protected readonly cards = new FormArray<CardForm>([cardForm(10)]);
  protected readonly form = new FormGroup({ cards: this.cards });

  private readonly value = toSignal(
    this.cards.valueChanges.pipe(
      startWith(null),
      map(() => validCards(this.cards.controls)),
    ),
    {
      requireSync: true,
    },
  );
  protected readonly ranking = computed(() => rankByDaysToPay(this.todayDate, this.value()));

  constructor() {
    addIcons({ addOutline, closeOutline });
  }

  protected add(): void {
    if (this.cards.length < MAX_CARDS) this.cards.push(cardForm());
  }

  protected remove(index: number): void {
    this.cards.removeAt(index);
  }
}
