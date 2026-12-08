import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { CONTACT_EMAIL, LEGAL_UPDATED_AT, RESPONSIBLE_NAME } from '../../core/contact';
import { legalBackHref } from './legal-back';

/**
 * Política de privacidade (LGPD, Lei 13.709/2018). Pública: a Play Store exige o link, e quem
 * vai criar a conta precisa poder ler antes. Descreve só o que o app faz de verdade.
 */
@Component({
  selector: 'app-privacy',
  imports: [RouterLink, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent],
  styleUrl: './legal-page.scss',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="backHref()" text="Voltar" />
        </ion-buttons>
        <ion-title>Privacidade</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <article class="legal">
        <h1>Política de privacidade</h1>
        <p class="updated">Atualizada em {{ updatedAt }}.</p>

        <p>
          O Meu Cofrinho ajuda você a controlar os gastos no cartão de crédito. Esta política explica,
          sem juridiquês, quais dados o app guarda, para quê e como você controla tudo isso. O responsável
          pelos dados (controlador, na LGPD) é {{ responsible }}, que você encontra em
          <a [href]="'mailto:' + email">{{ email }}</a>. Esse e-mail também é o canal do encarregado de dados.
        </p>

        <h2>Quais dados guardamos</h2>
        <ul>
          <li><strong>Cadastro:</strong> nome e e-mail. A senha nunca é guardada: só um resumo cifrado (hash bcrypt) que não dá para reverter.</li>
          <li>
            <strong>O que você digita no app:</strong> cartões (apelido, bandeira, limite, teto, dias de fechamento e
            vencimento), compras, parcelas, contas fixas e categorias.
            <strong>Não pedimos nem guardamos número do cartão, código de segurança ou senha de banco.</strong>
          </li>
          <li>
            <strong>Planejamento, se você usar:</strong> rendas (inclusive salário bruto, 13º e férias, para calcular o
            líquido), meta de guardar, metas de viagem e aportes.
          </li>
          <li>
            <strong>Casal, se você se vincular a alguém:</strong> com quem você está vinculado, se escolheu mostrar o
            seu total do mês, quais metas de viagem você dividiu com essa pessoa, quais categorias você marcou como "do
            casal" e se aceitou dividir as contas pela renda.
          </li>
          <li>
            <strong>Aportes nas metas de viagem divididas:</strong> quem guardou cada valor. Se você excluir a conta,
            os seus aportes saem também das metas da outra pessoa.
          </li>
          <li>
            <strong>Senha nova, se você pedir:</strong> um resumo (hash) do link enviado ao seu e-mail. O link vale 30
            minutos e uma vez só; depois disso é apagado.
          </li>
          <li><strong>Verificação em duas etapas, se você ativar:</strong> a chave do app autenticador, cifrada, e os códigos de recuperação, só em hash.</li>
          <li><strong>Registros técnicos:</strong> endereço IP, data, hora e endereço das chamadas ao servidor, para proteger a conta contra ataques. Ficam guardados por 30 dias.</li>
        </ul>

        <h2>Para que usamos</h2>
        <ul>
          <li>Para o app funcionar: mostrar faturas, parcelas, tetos e a projeção dos próximos meses.</li>
          <li>Para proteger sua conta: limitar tentativas de login, detectar sessão roubada e investigar abusos.</li>
          <li>Para enviar ao seu e-mail o link de senha nova, só quando você pedir em "Esqueci minha senha".</li>
        </ul>
        <p>
          Não vendemos seus dados, não usamos para publicidade e não montamos perfil para terceiros.
          As bases legais são a execução do contrato de uso do app (art. 7º, V, da LGPD) e, para os registros
          de segurança, o legítimo interesse (art. 7º, IX).
        </p>

        <h2>Com quem os dados ficam</h2>
        <p>
          Só com os serviços que fazem o app funcionar: o servidor da API e o banco de dados ficam no Microsoft Azure
          (região Brasil Sul, em São Paulo), e o site é entregue pelo Firebase Hosting, do Google. Esses provedores podem manter servidores fora do Brasil.
          Eles só guardam e transmitem os dados; não podem usá-los para outros fins.
        </p>
        <p>
          No casal, a outra pessoa vê só o seu nome e, se você ligar essa opção, o total do seu mês. Se você dividir
          uma meta de viagem com ela, ela vê essa meta (nome, valor e data) e os aportes que cada um fez nela. Nunca o
          seu e-mail, compras, cartões, rendas ou as metas que você não dividiu. Desfazer o vínculo encerra isso na
          hora; os aportes que a outra pessoa já fez continuam na sua meta.
        </p>
        <p>
          No acerto do mês, a outra pessoa vê o total que você gastou nas categorias que você marcou como "do casal",
          nunca as compras nem as outras categorias. Se vocês dois aceitarem dividir pela renda, cada um vê a
          porcentagem de cada um no mês, calculada pela renda que vocês cadastraram no Planejamento. A renda em si não
          aparece, mas a porcentagem, junto com a própria renda, permite à outra pessoa calcular a sua. Por isso só
          vale com o aceite dos dois, e qualquer um pode desligar.
        </p>
        <p>
          Em "Enviar pelo WhatsApp", no fechamento do mês, o app monta um resumo só com totais (sem a lista de
          compras) e entrega ao app que você escolher. O envio é seu: a mensagem passa a seguir as regras do WhatsApp
          (ou do app escolhido), e não guardamos com quem você compartilhou.
        </p>
        <p>
          Ao importar a fatura, o arquivo do banco é lido no seu aparelho e não é enviado para nós. Só as compras que
          você confirmar na prévia são gravadas, como se você as tivesse digitado.
        </p>

        <h2>Cookies e dados no seu aparelho</h2>
        <p>
          O app não usa cookies, ferramentas de análise nem de publicidade. No aparelho ficam só a sua sessão
          (no Android, cifrada com uma chave protegida pelo sistema), a cor que você escolheu para o app e, se você
          ligar os lembretes, quais avisos quer receber. Os lembretes são agendados no próprio celular, sem passar
          pelos nossos servidores, e não mostram valores. Como são necessários para o app funcionar, não pedimos
          consentimento para eles.
        </p>

        <h2>Segurança</h2>
        <p>
          Toda comunicação é cifrada (HTTPS). A sessão expira sozinha em até 30 dias, o login tem limite de tentativas
          e você pode ativar a verificação em duas etapas em Perfil › Conta e segurança. Criar uma senha nova pelo
          link do e-mail tira todos os aparelhos da conta e não desliga a verificação em duas etapas. Fazemos cópias de segurança
          diárias, com acesso restrito.
        </p>

        <h2>Por quanto tempo</h2>
        <p>
          Enquanto sua conta existir. Ao excluí-la, os dados saem do banco na hora; as cópias de segurança
          são apagadas automaticamente em até 30 dias.
        </p>

        <h2>Seus direitos</h2>
        <p>Pela LGPD (art. 18), você pode, a qualquer momento:</p>
        <ul>
          <li>
            saber quais dados temos e receber uma cópia deles: em
            <a routerLink="/inicio/perfil/conta">Perfil › Conta e segurança › Baixar meus dados</a>, em planilhas;
          </li>
          <li>corrigir seus dados: nome, e-mail e senha em Perfil › Conta e segurança; o resto, na própria tela de cada um;</li>
          <li>
            excluir a conta e todos os dados: em <a routerLink="/inicio/perfil/conta">Perfil › Conta e segurança › Excluir conta</a>,
            ou pedindo por e-mail;
          </li>
          <li>saber com quem os dados são compartilhados.</li>
        </ul>
        <p>
          Para pedir qualquer um desses, escreva para <a [href]="'mailto:' + email">{{ email }}</a>.
          Respondemos em até 15 dias. Se não ficar satisfeito, você pode reclamar à Autoridade Nacional de Proteção
          de Dados (ANPD).
        </p>

        <h2>Idade mínima</h2>
        <p>O Meu Cofrinho é para maiores de 18 anos.</p>

        <h2>Mudanças nesta política</h2>
        <p>
          Se esta política mudar, avisamos no app antes de a mudança valer. Leia também os
          <a routerLink="/termos">Termos de uso</a>.
        </p>
      </article>
    </ion-content>
  `,
})
export class PrivacyPage {
  protected readonly email = CONTACT_EMAIL;
  protected readonly responsible = RESPONSIBLE_NAME;
  protected readonly updatedAt = LEGAL_UPDATED_AT;
  protected readonly backHref = legalBackHref();
}
