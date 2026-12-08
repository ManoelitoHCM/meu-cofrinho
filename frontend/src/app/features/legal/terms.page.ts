import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { CONTACT_EMAIL, LEGAL_UPDATED_AT, RESPONSIBLE_NAME } from '../../core/contact';
import { legalBackHref } from './legal-back';

/** Termos de uso. Públicos, como a política de privacidade. */
@Component({
  selector: 'app-terms',
  imports: [RouterLink, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent],
  styleUrl: './legal-page.scss',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="Voltar" />
        </ion-buttons>
        <ion-title>Termos de uso</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <article class="legal">
        <h1>Termos de uso</h1>
        <p class="updated">Atualizados em {{ updatedAt }}.</p>

        <p>
          Estes termos valem entre você e {{ responsible }}, responsável pelo Meu Cofrinho. Ao criar a conta,
          você concorda com eles e com a <a routerLink="/privacidade">Política de privacidade</a>.
        </p>

        <h2>O que o app é (e o que não é)</h2>
        <ul>
          <li>Uma ferramenta para organizar gastos no cartão de crédito: parcelas, tetos, contas fixas e projeção das faturas.</li>
          <li>Não é banco nem instituição financeira. Não acessa sua conta bancária nem o seu cartão.</li>
          <li>
            Os valores são os que você digita. A projeção é uma estimativa e não substitui a fatura oficial do banco.
            As decisões sobre o seu dinheiro são suas.
          </li>
        </ul>

        <h2>Sua conta</h2>
        <ul>
          <li>Você precisa ter 18 anos ou mais e informar dados verdadeiros.</li>
          <li>Cuide da sua senha. Recomendamos ativar a verificação em duas etapas em Perfil › Conta e segurança.</li>
          <li>Você pode excluir a conta quando quiser, no próprio app.</li>
        </ul>

        <h2>Uso permitido</h2>
        <p>
          Não é permitido tentar invadir o sistema, acessar dados de outras pessoas, sobrecarregar o servidor ou
          automatizar o uso com robôs. Contas que fizerem isso podem ser suspensas ou encerradas.
        </p>

        <h2>Preço</h2>
        <p>
          Hoje o app é gratuito. Se surgir um plano pago, preço e condições aparecem antes de qualquer cobrança, e
          você pode desistir em até 7 dias da contratação, como garante o Código de Defesa do Consumidor (art. 49).
        </p>

        <h2>Disponibilidade</h2>
        <p>
          Fazemos o possível para o app ficar sempre no ar e guardamos cópias de segurança diárias, mas pode haver
          interrupções para manutenção ou por falhas de terceiros.
        </p>

        <h2>Mudanças nestes termos</h2>
        <p>Se os termos mudarem, avisamos no app antes de a mudança valer.</p>

        <h2>Lei aplicável</h2>
        <p>Valem as leis do Brasil. Conflitos são resolvidos no foro do seu domicílio.</p>

        <h2>Contato</h2>
        <p>Dúvidas, sugestões ou problemas: <a [href]="'mailto:' + email">{{ email }}</a>.</p>
      </article>
    </ion-content>
  `,
})
export class TermsPage {
  protected readonly email = CONTACT_EMAIL;
  protected readonly responsible = RESPONSIBLE_NAME;
  protected readonly updatedAt = LEGAL_UPDATED_AT;
  protected readonly backHref = legalBackHref();
}
