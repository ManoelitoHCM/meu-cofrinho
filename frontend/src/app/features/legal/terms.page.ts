import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { CONTACT_EMAIL, LEGAL_UPDATED_AT, RESPONSIBLE_NAME } from '../../core/contact';
import { SITE_URL } from '../../core/ui/page-title.strategy';
import { legalBackHref } from './legal-back';

/**
 * Termos de uso. Públicos, como a política de privacidade. Contrato de consumo: nada de cláusula que tire a
 * responsabilidade do fornecedor ou escolha um foro longe da pessoa (CDC, art. 51 e 101; D-218).
 */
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
          Estes termos são o contrato entre você e {{ responsible }}, pessoa física que desenvolve e mantém o Meu
          Cofrinho. Ao criar a conta, você concorda com eles. Como os seus dados são tratados está na
          <a routerLink="/privacidade">Política de privacidade</a>, que vale junto com estes termos.
        </p>

        <h2>O que o app é (e o que não é)</h2>
        <ul>
          <li>
            Uma ferramenta para organizar gastos no cartão de crédito: parcelas, tetos, contas fixas, projeção das
            faturas e planejamento.
          </li>
          <li>
            Não é banco nem instituição financeira e não presta consultoria financeira, de investimentos, contábil ou
            tributária. Não acessa sua conta bancária nem o seu cartão.
          </li>
          <li>
            Os valores são os que você digita. A projeção e o "Cabe no cartão?" são estimativas e não substituem a
            fatura oficial do banco.
          </li>
          <li>
            O salário líquido estimado (a partir do bruto, do 13º e das férias) usa as tabelas oficiais de INSS e
            Imposto de Renda do ano, sem dependentes, pensão, plano de saúde ou outros descontos. Confira sempre no
            contracheque.
          </li>
          <li>As decisões sobre o seu dinheiro são suas.</li>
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
          automatizar o uso com robôs. Contas que fizerem isso podem ser suspensas ou encerradas. Avisamos por e-mail,
          com o motivo, a não ser que o aviso atrapalhe a proteção de outras pessoas, e você continua podendo pedir uma
          cópia dos seus dados.
        </p>

        <h2>Seus dados são seus</h2>
        <p>
          O que você digita no app é seu. Usamos só para o app funcionar, como explica a Política de privacidade, e
          você pode baixar uma cópia ou excluir tudo quando quiser.
        </p>

        <h2>Preço, planos e reembolso</h2>
        <p>Hoje o app é gratuito e não tem anúncios. Se surgir um plano pago:</p>
        <ul>
          <li>o preço, o que ele inclui e a forma de cobrança aparecem antes de você contratar;</li>
          <li>
            você pode desistir em até 7 dias da contratação e recebe de volta tudo o que pagou (Código de Defesa do
            Consumidor, art. 49);
          </li>
          <li>
            depois disso, você pode cancelar quando quiser, sem multa, e o plano continua valendo até o fim do período
            já pago;
          </li>
          <li>
            a assinatura feita pela Google Play é cobrada e cancelada pela própria Play; o reembolso pode ser pedido
            por ela ou pelo nosso e-mail.
          </li>
        </ul>

        <h2>Disponibilidade</h2>
        <p>
          Fazemos o possível para o app ficar sempre no ar e guardamos cópias de segurança diárias, mas pode haver
          interrupções para manutenção ou por falhas de terceiros. Depois de um tempo sem uso, o servidor pode levar
          alguns segundos para responder.
        </p>

        <h2>Responsabilidades</h2>
        <p>
          Respondemos pelos defeitos do serviço como prevê o Código de Defesa do Consumidor. Não respondemos quando o
          problema vem só de valores digitados errado ou de alguém que usou a sua senha ou o seu aparelho por descuido
          seu (art. 14, § 3º).
        </p>

        <h2>Propriedade intelectual e software de terceiros</h2>
        <p>
          O nome Meu Cofrinho, o ícone, o visual e o código do app são de {{ responsible }} e não podem ser copiados
          sem autorização. O app usa software livre (como Angular, Ionic e Capacitor), os ícones Ionicons e as fontes
          DM Sans e Bricolage Grotesque, cada um com a sua licença (MIT e SIL Open Font License): veja a
          <a [href]="licensesUrl" target="_blank" rel="noopener">lista completa de licenças</a>.
        </p>

        <h2>Se o app for encerrado</h2>
        <p>
          Se o Meu Cofrinho deixar de funcionar de vez, avisamos com pelo menos 30 dias de antecedência, para você
          baixar seus dados.
        </p>

        <h2>Mudanças nestes termos</h2>
        <p>
          Se os termos mudarem, avisamos no app antes de a mudança valer. Se não concordar, você pode excluir a conta
          antes disso.
        </p>

        <h2>Lei aplicável e foro</h2>
        <p>
          Valem as leis do Brasil, em especial o Código de Defesa do Consumidor (Lei 8.078/1990), a LGPD (Lei
          13.709/2018) e o Marco Civil da Internet (Lei 12.965/2014). Se houver um conflito, escreva antes para nós:
          quase tudo se resolve por e-mail. Se for à Justiça, você pode usar o foro do seu domicílio (CDC, art. 101, I).
        </p>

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
  /** Gerada no build (scripts/publish-licenses.mjs). Endereço completo: no app, abre no navegador. */
  protected readonly licensesUrl = `${SITE_URL}/3rdpartylicenses.txt`;
}
