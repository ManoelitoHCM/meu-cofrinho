# Cabe no Cartão — Frontend

App Ionic + Angular: o mesmo código roda no navegador e vira app Android pelo Capacitor.

## Rodando

```bash
npm install
npm start            # http://localhost:4200 (precisa do backend em http://localhost:8080)
```

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm start` | servidor de desenvolvimento com recarga automática |
| `npm test` | testes unitários (Vitest) |
| `npm run build` | build de produção em `www/`; no fim, o `postbuild` copia a lista de licenças do software de terceiros (`3rdpartylicenses.txt`) para `www/browser`, onde ela vai ao ar e os termos de uso apontam para ela, e grava o HTML de cada página pública (`www/browser/<página>/index.html`, com o título, a descrição, o canonical e a prévia do link dela). Os scripts de publicação e do Android passam por ele |
| `npm run start:pwa` | build de produção apontando para a API local, servido em http://localhost:4200 com service worker (para testar o PWA) |
| `npm run api:update` | baixa o contrato OpenAPI do backend local e gera o cliente TypeScript |
| `npm run android:dev` | build para o app Android (API local) e copia para o projeto nativo em `android/` |
| `npm run android:prod` | o mesmo, com a API de produção (Azure): app para usar de verdade, sem o computador |
| `npm run android:open` | abre o projeto Android no Android Studio |
| `npm run check:release` | confere o que não pode ir ao ar (e-mail de contato ainda marcador, CSP sem a URL da API) |
| `npm run deploy:web` | conferência acima, build de produção e publicação no Firebase Hosting (normalmente quem publica é o CI) |

## Cliente da API

O cliente HTTP é gerado a partir do contrato OpenAPI do backend, então tipos e rotas nunca
ficam desatualizados em relação à API:

1. Suba o backend no perfil `dev` (`mvn spring-boot:run`).
2. Rode `npm run api:update`.
3. O contrato fica em `openapi/api-docs.json` e o código gerado em `src/app/core/api/generated/`.

Nunca edite os arquivos gerados: rode o comando de novo quando a API mudar.

## Estrutura

```
src/app/
  core/        serviços globais: cliente da API, autenticação, PWA e componentes de UI reutilizáveis
  layout/      navegação por abas e seções
  features/    uma pasta por assunto (home, purchases, purchase-check, purchase-import, cards, categories, invoices,
               projection, fixed-expenses, planning, travel, couple, profile, reminders, report, auth, account,
               legal, tools, guides, not-found)
resources/         ícone do app em SVG (fonte dos PNGs de public/icons)
src/environments/  URL da API por ambiente
src/theme/         cores do app
```

## PWA

O app pode ser instalado pelo navegador (Chrome: menu › Instalar app). O service worker guarda
os arquivos do app, então ele abre rápido e até sem internet; os dados sempre vêm da API.

- O service worker só existe no build de produção. Para testar: `npm run start:pwa`.
- Versão nova publicada: o app avisa e oferece atualizar.
- Ícones em `public/icons/`, gerados a partir de `resources/icon.svg`.

## App Android (Capacitor)

Pré-requisito: [Android Studio](https://developer.android.com/studio) (traz o SDK, o `adb` e o emulador).

```bash
# backend rodando (mvn spring-boot:run) e emulador ou celular ligado
npm run android:dev      # build com a API em http://localhost:8080, cap sync e adb reverse
npm run android:open     # abre no Android Studio; Run ▶
```

- O app chama `http://localhost:8080`; o `adb reverse` leva essa porta do aparelho até o computador.
  Depois de reiniciar o emulador ou reconectar o celular: `npm run android:reverse`.
- **Não use o IP da rede** (`10.0.2.2`, `192.168...`): no Android 17 isso exige a permissão
  `ACCESS_LOCAL_NETWORK` e a chamada fica pendurada sem erro (D-099).
- **Celular sem cabo:** depuração por Wi-Fi (Android 11+). Em *Opções do desenvolvedor › Depuração por Wi-Fi ›
  Parear dispositivo com código*, rode `adb pair IP:PORTA` com o código e depois `adb connect IP:PORTA`
  (a porta da tela principal da depuração por Wi-Fi, não a do pareamento).
- HTTP sem TLS só no build de **debug** e só para `localhost` (`android/app/src/debug/`). O release só fala HTTPS.
- Depois de mudar o código web, rode `npm run android:dev` de novo: o app nativo usa uma cópia do build.
- Depurar: `chrome://inspect` no Chrome do computador mostra console e rede do app.
- **Plugins nativos:** `@capacitor/app` (botão voltar), `capacitor-secure-storage-plugin` (refresh token no
  Keystore), `@capacitor/filesystem` e `@capacitor/share` ("Baixar meus dados": o WebView não baixa arquivos,
  então o ZIP vai para o cache do app e abre o compartilhar do Android, D-183). Plugin novo: `npx cap sync android`.
- **`overrides` do `tar` no `package.json`:** o `@capacitor/cli` pede o `tar` 7, que tem falhas de segurança;
  o override força o 8 corrigido (D-185). Tire quando o Capacitor passar para o `tar` 8.

**App com a API de produção** (para usar no celular sem o computador ligado):

```bash
npm run android:prod                                   # build de produção (API do Azure) e cap sync
cd android && ./gradlew assembleDebug                  # APK em app/build/outputs/apk/debug/
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

O APK ainda é o de debug (assinado com a chave de desenvolvimento); o de release, para a Play Store, é a etapa 19.
Para voltar a desenvolver com a API local, rode `npm run android:dev` e instale de novo.

## Publicação (Firebase Hosting)

Site: https://meu-cofrinho-app.web.app (projeto Firebase `meu-cofrinho-app`).

**Automática:** todo push na `main` que mexe em `frontend/` publica o site depois dos testes (job `deploy-web` do
`.github/workflows/ci.yml`, com a mesma conferência do `check:release`). A configuração de uma vez está em
`infra/README.md`, seção "Publicação do site".

À mão, se precisar:

```bash
npm install -g firebase-tools   # uma vez
firebase login                  # uma vez (ou firebase login --reauth se expirar)
npm run deploy:web
```

- Configuração em `firebase.json`: toda rota cai no `index.html`; arquivos com hash no nome ficam em cache por 1 ano, o resto revalida a cada acesso.
- **CSP** (`Content-Security-Policy` no `firebase.json`): só scripts do próprio site, e chamadas só para o site e para a API.
  Ao trocar a URL da API no `environment.ts`, troque também o `connect-src`; o `deploy:web` barra a publicação se esquecer.
  O build de produção não embute CSS crítico (`inlineCritical: false`), porque isso gera um script inline que a CSP bloqueia.
- **E-mail de contato:** `src/app/core/contact.ts` e `.github/SECURITY.md`. O `check:release` barra a publicação se voltar a ser o marcador `[EMAIL DE CONTATO]`.
- SEO e compartilhamento: `src/index.html` (descrição e Open Graph), `src/app/core/seo.ts` (endereço oficial, título e descrição das páginas públicas, usados pelas rotas e pelo `scripts/publish-public-pages.mjs`), `public/robots.txt`, `public/sitemap.xml` (as mesmas páginas do `PUBLIC_PAGES`: o build confere) e `public/og-image.png` (1200 x 630).
- A URL da API de produção (Azure, `infra/README.md`) fica em `src/environments/environment.ts`.
