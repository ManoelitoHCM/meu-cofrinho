# Meu Cofrinho — Frontend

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
| `npm run build` | build de produção em `www/` |
| `npm run start:pwa` | build de produção apontando para a API local, servido em http://localhost:4200 com service worker (para testar o PWA) |
| `npm run api:update` | baixa o contrato OpenAPI do backend local e gera o cliente TypeScript |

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
  layout/      navegação por abas
  features/    uma pasta por assunto (home, purchases, cards, categories, invoices, projection, fixed-expenses, more, auth)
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
