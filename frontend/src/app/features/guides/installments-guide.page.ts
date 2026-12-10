import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { AuthService } from '../../core/auth/auth.service';

/**
 * Guia público "Como controlar compras parceladas no cartão" (D-214): texto para a busca, que leva
 * às ferramentas públicas e ao app. O exemplo usa valores redondos, conferidos à mão: a soma das
 * faturas dá o total das três compras.
 */
@Component({
  selector: 'app-installments-guide',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonButton,
  ],
  // Mesmo visual das ferramentas públicas
  styleUrl: '../tools/tool-page.scss',
  styles: `
    table {
      width: 100%;
      margin: 8px 0 16px;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 8px 4px;
      border-bottom: 1px solid var(--app-border);
      text-align: end;
    }
    th:first-child,
    td:first-child {
      text-align: start;
    }
    th {
      font-weight: 500;
      color: var(--app-text-muted);
    }
    tr.total td {
      font-weight: 600;
    }
    ol {
      padding-inline-start: 20px;
    }
  `,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="Voltar" />
        </ion-buttons>
        <ion-title>Compras parceladas</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <article class="tool">
        <h1>Como controlar compras parceladas no cartão</h1>
        <p class="lead">
          Cada parcela parece pequena, mas elas se somam: a compra de hoje ainda está na fatura
          daqui a muitos meses. Controlar é saber, mês a mês, quanto já está comprometido antes de
          parcelar de novo.
        </p>

        <h2>Por que as parcelas fogem do controle</h2>
        <p>
          A fatura de cada mês junta parcelas de compras feitas em meses diferentes. Quem olha só a
          fatura atual não vê o que já está marcado para as próximas. E o limite disponível também
          não mostra isso: ele diz quanto você ainda pode gastar, não quanto vai pagar em cada mês.
        </p>
        <p>
          Um exemplo, com três compras feitas no mesmo mês, todas sem juros: uma TV de R$ 2.400,00
          em 12x, um celular de R$ 1.800,00 em 10x e um tênis de R$ 600,00 em 3x.
        </p>
        <table>
          <thead>
            <tr>
              <th>Fatura</th>
              <th>TV</th>
              <th>Celular</th>
              <th>Tênis</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Meses 1 a 3</td>
              <td>200,00</td>
              <td>180,00</td>
              <td>200,00</td>
              <td>580,00</td>
            </tr>
            <tr>
              <td>Meses 4 a 10</td>
              <td>200,00</td>
              <td>180,00</td>
              <td>–</td>
              <td>380,00</td>
            </tr>
            <tr>
              <td>Meses 11 e 12</td>
              <td>200,00</td>
              <td>–</td>
              <td>–</td>
              <td>200,00</td>
            </tr>
          </tbody>
        </table>
        <p>
          São R$ 580,00 por mês nos três primeiros meses, antes de qualquer compra nova. E, no dia
          da compra, o limite cai R$ 4.800,00 de uma vez: ele só volta aos poucos, a cada parcela
          paga.
        </p>

        <h2>Seis passos para manter as parcelas sob controle</h2>
        <ol>
          <li>
            <h3>Anote cada compra com o número de parcelas</h3>
            <p>
              Valor total, quantas parcelas, em qual cartão e a data. Com a data e o fechamento do
              cartão, você sabe em qual fatura cai a primeira parcela, e as outras seguem mês a mês.
            </p>
          </li>
          <li>
            <h3>Some as próximas faturas</h3>
            <p>
              Monte uma lista dos próximos meses e ponha cada parcela no mês dela, como na tabela
              acima. Some também o que entra todo mês no cartão, como assinaturas. O total de cada
              mês é o que já está comprometido.
            </p>
          </li>
          <li>
            <h3>Defina um teto por fatura</h3>
            <p>
              Decida quanto da renda pode ir para o cartão por mês. Antes de parcelar, confira se
              todos os meses das parcelas ficam abaixo do teto, não só o primeiro. O
              <a routerLink="/simulador-de-compra-parcelada">simulador de compra parcelada</a> faz
              essa conta.
            </p>
          </li>
          <li>
            <h3>Compre no melhor dia</h3>
            <p>
              A partir do dia do fechamento, a compra entra na fatura seguinte e todas as parcelas
              andam um mês para a frente. Isso dá mais prazo, mas não diminui o que você deve. Com
              mais de um cartão, a
              <a routerLink="/melhor-dia-de-compra">calculadora do melhor dia de compra</a> mostra
              qual usar hoje.
            </p>
          </li>
          <li>
            <h3>Deixe folga no limite</h3>
            <p>
              Como a compra parcelada prende o valor inteiro, várias delas juntas podem deixar o
              cartão sem limite para uma emergência. Olhe o limite disponível antes de parcelar uma
              compra grande.
            </p>
          </li>
          <li>
            <h3>Confira a fatura quando ela fechar</h3>
            <p>
              Compare a fatura fechada com o que você esperava para o mês. Diferença costuma ser
              compra esquecida, assinatura nova ou cobrança que você não reconhece, e esta última
              vale contestar no banco.
            </p>
          </li>
        </ol>

        <h2>Planilha ou app?</h2>
        <p>
          Os dois funcionam se você anotar todas as compras. A planilha dá trabalho para espalhar as
          parcelas pelos meses e somar tudo de novo a cada compra nova. No app, você lança a compra
          uma vez e as parcelas já aparecem nas faturas certas.
        </p>

        <section class="cta">
          <p>
            Com o Cabe no Cartão, você lança cada compra uma vez e vê as próximas 12 faturas, o teto de
            cada cartão e quanto ainda cabe, sem ligar o app ao banco.
          </p>
          @if (loggedIn()) {
            <ion-button routerLink="/projecao">Abrir a projeção</ion-button>
          } @else {
            <ion-button routerLink="/cadastro">Criar conta grátis</ion-button>
          }
        </section>

        <footer>
          <p>
            Ferramentas grátis:
            <a routerLink="/melhor-dia-de-compra">melhor dia de compra</a> ·
            <a routerLink="/simulador-de-compra-parcelada">simulador de compra parcelada</a>
          </p>
          <p>
            <a routerLink="/privacidade">Privacidade</a> · <a routerLink="/termos">Termos de uso</a>
          </p>
        </footer>
      </article>
    </ion-content>
  `,
})
export class InstallmentsGuidePage {
  private readonly auth = inject(AuthService);

  protected readonly loggedIn = this.auth.isAuthenticated;
  protected readonly backHref = computed(() =>
    this.auth.isAuthenticated() ? '/inicio' : '/login',
  );
}
