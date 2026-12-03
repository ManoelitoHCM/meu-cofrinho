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
  core/        serviços globais (cliente da API, autenticação, saúde da API)
  layout/      navegação por abas
  features/    uma pasta por tela (inicio, compras, projecao, cartoes, mais)
src/environments/  URL da API por ambiente
src/theme/         cores do app
```
