import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { CONTACT_EMAIL, LEGAL_UPDATED_AT, RESPONSIBLE_NAME } from '../../core/contact';
import { legalBackHref } from './legal-back';

/**
 * Política de privacidade (LGPD, Lei 13.709/2018). Pública: a Play Store exige o link, e quem
 * vai criar a conta precisa poder ler antes. Descreve só o que o app faz de verdade (D-186, D-218).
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
          O Cabe no Cartão ajuda você a controlar os gastos no cartão de crédito. Esta política explica quais dados o
          app guarda, para quê, com quem eles ficam e como você controla tudo isso, como pede a Lei Geral de Proteção
          de Dados (LGPD, Lei 13.709/2018).
        </p>

        <h2>Em poucas palavras</h2>
        <ul>
          <li>Guardamos o que você digita para o app funcionar e o necessário para proteger a sua conta.</li>
          <li>Não pedimos número de cartão nem senha de banco, e o app não se conecta ao seu banco.</li>
          <li>Não vendemos seus dados, não mostramos anúncios e não usamos ferramentas de rastreamento.</li>
          <li>Os dados da sua conta ficam em servidores no Brasil.</li>
          <li>Você baixa uma cópia de tudo ou exclui a conta no próprio app, quando quiser.</li>
        </ul>

        <h2>Quem cuida dos seus dados</h2>
        <p>
          O responsável pelos dados (o controlador, na LGPD) é {{ responsible }}, pessoa física que desenvolve e mantém
          o app. Ele também faz o papel de encarregado, quem atende você e a Autoridade Nacional de Proteção de Dados
          (ANPD): qualquer assunto sobre os seus dados vai para <a [href]="'mailto:' + email">{{ email }}</a>.
        </p>

        <h2>Quais dados guardamos</h2>
        <ul>
          <li>
            <strong>Cadastro:</strong> nome e e-mail. A senha nunca é guardada: só um resumo cifrado (hash bcrypt) que
            não dá para reverter.
          </li>
          <li>
            <strong>O que você digita no app:</strong> cartões (apelido, bandeira, limite, teto, dias de fechamento e
            vencimento), compras, parcelas, contas fixas e categorias.
            <strong>Não pedimos nem guardamos número do cartão, código de segurança ou senha de banco.</strong>
          </li>
          <li>
            <strong>Planejamento, se você usar:</strong> rendas (inclusive salário bruto, 13º e férias, para calcular o
            líquido), o saldo da conta que você digitar, meta de guardar, metas de viagem e aportes.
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
          <li>
            <strong>Verificação em duas etapas, se você ativar:</strong> a chave do app autenticador, cifrada, e os
            códigos de recuperação, só em hash.
          </li>
          <li>
            <strong>Registros de segurança:</strong> data e hora de eventos da conta (criação, login, troca de senha ou
            de e-mail, verificação em duas etapas, exclusão), ligados ao número interno da conta, e as tentativas
            bloqueadas, com o e-mail mascarado. O endereço IP só fica registrado quando alguém passa do limite de
            tentativas de login ou de cadastro; fora isso, ele serve na hora para contar as tentativas e não é gravado.
          </li>
        </ul>
        <p>
          Não pedimos dados sensíveis, como saúde, religião ou origem racial. Os campos de texto livre, como a descrição
          de uma compra ou o nome de uma categoria, são seus: evite escrever neles esse tipo de informação.
        </p>

        <h2>Para que usamos, e com que base legal</h2>
        <ul>
          <li>
            <strong>Para o app funcionar</strong> (execução do contrato, art. 7º, V, da LGPD): mostrar faturas,
            parcelas, tetos e a projeção, calcular o planejamento, mostrar à pessoa vinculada a você o que você escolheu
            compartilhar e enviar o link de senha nova quando você pede.
          </li>
          <li>
            <strong>Para proteger a sua conta e o serviço</strong> (legítimo interesse, art. 7º, IX): limitar
            tentativas de login, detectar sessão roubada e investigar abusos. Você pode se opor a esse uso, mas sem ele
            não conseguimos manter a conta segura.
          </li>
        </ul>
        <p>
          Não vendemos seus dados, não os usamos para publicidade e não montamos perfil para terceiros. Os cálculos do
          app (fatura, projeção, "Cabe no cartão?" e o líquido estimado do salário) aparecem só para você: nenhum deles
          decide algo sobre você nem é enviado a ninguém.
        </p>

        <h2>Com quem os dados ficam</h2>
        <p>
          Os dados da sua conta, inclusive as cópias de segurança, ficam no Microsoft Azure, na região Brasil Sul (São
          Paulo). O site e os arquivos do app são entregues pelo Firebase Hosting, do Google, por uma rede de servidores
          espalhada pelo mundo: por ela passa o pedido de cada página (o endereço IP e dados técnicos do navegador), não
          os dados da sua conta. Essa transferência internacional é necessária para entregar o serviço que você pediu
          (art. 33, IX, da LGPD).
        </p>
        <p>
          Microsoft e Google atuam como operadores: só guardam e transmitem os dados, seguem contratos de proteção de
          dados e não podem usá-los para fins próprios.
        </p>
        <p>
          No casal, a outra pessoa vê só o seu nome e, se você ligar essa opção, o total do seu mês. Se você dividir
          uma meta de viagem com ela, ela vê essa meta (nome, valor e data) e os aportes que cada um fez nela. Nunca o
          seu e-mail, compras, cartões, rendas, saldo ou as metas que você não dividiu. Desfazer o vínculo encerra isso na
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
          O app não usa cookies, ferramentas de análise nem de publicidade. No seu aparelho ficam só as informações de
          que ele precisa para funcionar:
        </p>
        <ul>
          <li>
            a sua sessão, para você não precisar entrar a cada visita: no navegador, no armazenamento local; no
            Android, cifrada com uma chave protegida pelo sistema. Ela expira em até 30 dias, ou quando você sai;
          </li>
          <li>a cor que você escolheu para o app;</li>
          <li>
            se você ligar os lembretes, quais avisos quer receber. Eles são agendados no próprio celular, sem passar
            pelos nossos servidores, e não mostram valores;
          </li>
          <li>
            no site, uma cópia dos arquivos do app (o service worker), para abrir mais rápido e avisar quando há versão
            nova. Nenhum dado seu entra nela.
          </li>
        </ul>
        <p>
          O site só carrega scripts e fontes servidos por ele mesmo (as fontes não vêm do Google Fonts), e a política de
          segurança do navegador (CSP) bloqueia qualquer outro. Como tudo acima é estritamente necessário para o serviço
          que você pediu, não há aviso de consentimento de cookies. Se um dia o app usar algo que não seja necessário,
          como medir o uso ou mostrar anúncios, vamos pedir a sua permissão antes.
        </p>

        <h2>Segurança</h2>
        <p>
          Toda comunicação é cifrada (HTTPS). A sessão expira sozinha em até 30 dias, o login tem limite de tentativas
          e você pode ativar a verificação em duas etapas em Perfil › Conta e segurança. Criar uma senha nova pelo
          link do e-mail tira todos os aparelhos da conta e não desliga a verificação em duas etapas. O banco tem
          cópias de segurança diárias, cifradas e com acesso restrito.
        </p>
        <p>
          Se acontecer um incidente de segurança que possa trazer risco ou dano relevante a você, avisamos você e a
          ANPD, como manda a LGPD (art. 48).
        </p>

        <h2>Por quanto tempo</h2>
        <ul>
          <li><strong>Seus dados:</strong> enquanto a conta existir. Ao excluí-la, eles saem do banco na hora.</li>
          <li>
            <strong>Cópias de segurança do banco:</strong> são substituídas automaticamente em até 7 dias. Nesse
            período, só servem para recuperar o serviço depois de uma falha.
          </li>
          <li><strong>Registros de segurança:</strong> 30 dias.</li>
        </ul>

        <h2>Seus direitos</h2>
        <p>Pela LGPD (art. 18), você pode, a qualquer momento:</p>
        <ul>
          <li>
            confirmar que temos dados seus e acessá-los: em
            <a routerLink="/inicio/perfil/conta">Perfil › Conta e segurança › Baixar meus dados</a>, na hora, em
            planilhas;
          </li>
          <li>
            levar seus dados para outro serviço (portabilidade): as mesmas planilhas, em formato aberto (CSV), abrem em
            qualquer programa;
          </li>
          <li>corrigir seus dados: nome, e-mail e senha em Perfil › Conta e segurança; o resto, na própria tela de cada um;</li>
          <li>
            excluir a conta e todos os dados: em <a routerLink="/inicio/perfil/conta">Perfil › Conta e segurança › Excluir conta</a>,
            ou pedindo por e-mail;
          </li>
          <li>
            desfazer o que você escolheu compartilhar: o vínculo do casal, o total do mês e a divisão pela renda se
            desligam quando você quiser;
          </li>
          <li>saber com quem os dados são compartilhados: está na seção "Com quem os dados ficam";</li>
          <li>opor-se ao uso por legítimo interesse e pedir que apaguemos dados desnecessários ou excessivos.</li>
        </ul>
        <p>
          Para pedir qualquer um desses, escreva para <a [href]="'mailto:' + email">{{ email }}</a>.
          Respondemos em até 15 dias (art. 19). Se não ficar satisfeito, você pode reclamar à ANPD.
        </p>

        <h2>Idade mínima</h2>
        <p>
          O Cabe no Cartão é para maiores de 18 anos. Se soubermos de uma conta de alguém mais novo, ela é excluída.
        </p>

        <h2>Mudanças nesta política</h2>
        <p>
          Se mudarmos algo importante, como um dado novo, uma finalidade nova ou um serviço novo que receba seus dados,
          avisamos no app antes de a mudança valer. A data no alto desta página mostra a versão em vigor. Leia também
          os <a routerLink="/termos">Termos de uso</a>.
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
