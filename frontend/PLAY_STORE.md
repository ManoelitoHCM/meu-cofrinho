# Publicar o app Android na Play Store

Passo a passo para gerar o app assinado e publicar. O código já está pronto. O que está aqui é feito à mão, uma vez (conta, chave e ficha da loja) ou a cada versão (build e envio).

## 1. Conta no Play Console (uma vez)

- Taxa única de US$ 25. A mesma conta publica quantos apps você quiser, para sempre.
- Tipo **pessoal**. Pede documento e cartão no seu nome, e o e-mail de contato (`mhcm.dev@gmail.com`).
- Contas pessoais novas precisam de um **teste fechado com pelo menos 12 testadores, por 14 dias seguidos**, antes de liberar a produção (passo 6). Chame 15 a 20 pessoas: alguém sempre sai.
- Ao verificar a identidade no Play Console, o app também fica registrado para a verificação de desenvolvedor do Android. No Brasil ela vale desde 30/09/2026, inclusive para APK instalado fora da loja.

## 2. Chave de envio (uma vez, e nunca perder)

A Play Store usa duas chaves:
- **Chave do app:** fica com o Google (Play App Signing, ligado por padrão em apps novos). É a que assina o que chega aos celulares.
- **Chave de envio (upload key):** fica com você. Só prova ao Google que o `.aab` veio de você. Se ela vazar ou se perder, dá para pedir a troca no Play Console; sem nenhuma das duas, o app não recebe mais atualização.

Gerar (o `keytool` vem com o JDK; o do Android Studio fica em `C:\Program Files\Android\Android Studio\jbr\bin`):

```bash
keytool -genkeypair -v -keystore C:/Users/manoe/chaves/meu-cofrinho-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

- Guarde o `.jks` **fora do repositório** e faça uma cópia num lugar seguro (gerenciador de senhas ou pasta privada na nuvem).
- As duas senhas vão para o gerenciador de senhas.
- Copie `android/keystore.properties.example` para `android/keystore.properties` e preencha. Esse arquivo, o `.jks` e a pasta `release/` estão no `.gitignore`.

## 3. Versão (a cada envio)

A versão vem do `"version"` do `package.json`:
- `1.0.0` vira `versionName 1.0.0` e `versionCode 10000`.
- A Play Store recusa um `versionCode` repetido. Antes de cada envio, suba a versão e faça o commit:

```bash
npm version patch    # 1.0.0 → 1.0.1 (correção); minor: 1.1.0 (novidade); major: 2.0.0
```

## 4. Build de release

```bash
npm run android:release
```

Esse script:
1. Confere a chave, a API em HTTPS, o manifesto sem HTTP liberado e o `check:release` do site.
2. Faz o build de produção e o `cap sync`.
3. Roda `gradlew bundleRelease assembleRelease`.
4. Deixa em `frontend/release/`:
   - `cabe-no-cartao-<versão>.aab`, que vai para a Play Store;
   - `cabe-no-cartao-<versão>.apk`, assinado, para instalar direto no celular ou guardar.

Para testar o APK de release no celular, desinstale antes o de debug (as assinaturas são diferentes). Os dados ficam na API, então basta entrar de novo.

```bash
adb uninstall br.com.cabenocartao.app
adb install release/cabe-no-cartao-1.0.0.apk
```

Ícones e splash saem de `resources/` (`icon.svg` e os PNGs gerados a partir dele). Depois de mudar o desenho: `npm run android:assets`. O gerador também reescreve o `AndroidManifest.xml` e os dois XML de `mipmap-anydpi-v26/`: desfaça essas mudanças com `git checkout` (o fundo do ícone é a cor `ic_launcher_background`, sem margem, para não sobrar um filete na borda).

## 5. Ficha da loja e conteúdo do app (uma vez)

No Play Console: **Criar app** → nome "Cabe no Cartão", idioma português (Brasil), app, gratuito.

**Ficha principal da loja**
- Descrição curta (até 80 caracteres): *Controle o cartão de crédito: parcelas, teto do mês e as faturas que vêm.*
- Descrição completa: o que o app faz, que não acessa o banco nem o cartão de verdade, e que os dados podem ser excluídos.
- Ícone 512×512: `public/icons/icon-512.png`.
- Imagem de destaque 1024×500 (falta fazer).
- Pelo menos 2 capturas de tela do celular: início, compras, projeção, mês da projeção.
- Categoria: **Finanças**.
- E-mail de contato.
- Política de privacidade: `https://meu-cofrinho-app.web.app/privacidade`.

**Conteúdo do app**
- **Acesso ao app:** o app exige login, então informe uma conta de teste (e-mail e senha), com o MFA **desligado**, para a revisão do Google.
- **Anúncios:** não.
- **Classificação de conteúdo:** responder o questionário (app de finanças, sem conteúdo sensível).
- **Público-alvo:** 18+.
- **Recursos financeiros:** declarar que o app **não** oferece empréstimo, investimento, pagamento nem conta bancária. É só controle pessoal de gastos.
- **Segurança dos dados:**
  - Coletados: nome e e-mail (gerenciamento da conta) e informações financeiras digitadas pela pessoa (compras, cartões, contas fixas, rendas, saldo inicial da conta, metas de viagem), para o funcionamento do app. Nada é compartilhado com terceiros: Azure e Firebase só guardam e entregam os dados por conta do app. No casal, o parceiro vê só o nome e o que a pessoa escolhe mostrar: o total do mês e as metas de viagem que ela dividir (com os aportes de cada um).
  - Criptografia em trânsito: sim (HTTPS).
  - Lembretes (D-201): notificações locais, agendadas no celular; nada sai do aparelho por causa delas, então não entram no formulário. O app pede a permissão de notificação (Android 13 em diante) só quando a pessoa liga um lembrete, e não declara alarme exato.
  - Exclusão: sim, pelo app (Perfil, no ícone do Início › Conta e segurança › Excluir conta). O formulário pede também um **link na web** que explique como pedir a exclusão: use a política de privacidade (`https://meu-cofrinho-app.web.app/privacidade`), cuja seção "Seus direitos" explica a exclusão pelo app, pelo site ou por e-mail, e o prazo dos backups (30 dias).

## 6. Teste fechado → produção

1. **Testes → Teste fechado → Criar faixa.** Adicione os testadores por lista de e-mails ou por um Grupo do Google.
2. **Criar versão:** envie o `.aab`, escreva as notas da versão e publique na faixa.
3. Mande aos testadores o **link de participação**. Cada um aceita e instala pela Play Store.
4. Depois de **14 dias seguidos com 12 ou mais testadores**, o Play Console libera **Solicitar acesso à produção**, com perguntas sobre o teste. A análise leva alguns dias.
5. Aprovado: crie a versão de produção (pode promover a mesma do teste fechado).

## 7. Fora da Play Store

- **GitHub Releases:** anexe o `.apk` de `release/` a uma release do repositório para guardar cada versão com link de download.
- **Firebase App Distribution:** envia builds para testadores sem passar pela loja.
- O APK de `release/` é assinado com a chave de envio, e o da Play Store com a chave do Google. Por isso os dois não se atualizam um pelo outro: para trocar, desinstale antes.
- Para distribuir o APK fora da loja no Brasil, confira no Play Console (verificação de desenvolvedor) se o app e a chave que assina esse APK estão registrados. Sem isso, o Android pode bloquear a instalação.
