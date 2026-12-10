# API do Cabe no Cartão

API REST em JSON, versionada em `/api/v1`. Este documento explica as regras gerais e cada rota. A fonte da verdade
é o contrato OpenAPI 3.1 que a própria API gera:

- **Contrato:** [`frontend/openapi/api-docs.json`](../frontend/openapi/api-docs.json), atualizado com
  `npm run api:update` (o front gera o cliente TypeScript a partir dele).
- **Swagger UI:** http://localhost:8080/swagger-ui.html, só no perfil `dev` (desligado em produção).

## Sumário

- [Convenções](#convenções)
- [Erros](#erros)
- [Limites](#limites)
- [Autenticação](#autenticação)
- [Conta e verificação em duas etapas](#conta-e-verificação-em-duas-etapas)
- [Cartões](#cartões)
- [Categorias](#categorias)
- [Compras](#compras)
- [Faturas e projeção](#faturas-e-projeção)
- [Fechamento do mês](#fechamento-do-mês)
- [Contas fixas](#contas-fixas)
- [Renda e planejamento](#renda-e-planejamento)
- [Metas de viagem](#metas-de-viagem)
- [Casal](#casal)

## Convenções

| Assunto | Regra |
| --- | --- |
| Endereço | Local: `http://localhost:8080`. Todas as rotas começam com `/api/v1` |
| Autenticação | `Authorization: Bearer <accessToken>` em todas as rotas, menos as de `/auth` e `GET /categories/defaults` |
| Dados de outra pessoa | Cada um só vê o que é seu. Um id de outra conta responde **404**, como se não existisse |
| Dinheiro | Número em reais com até 2 casas: `1234.56`. Sem separador de milhar |
| Datas | `AAAA-MM-DD` (`2026-12-07`). Meses de fatura e de planejamento: `AAAA-MM` (`2027-03`). Instantes em ISO-8601 UTC |
| Criação | `201 Created`, com o recurso no corpo e o endereço dele no header `Location` |
| Exclusão | `204 No Content`, sem corpo |
| Listagens | `?page=0&size=20&sort=campo,asc`. Máximo de 100 por página. Cada listagem tem uma ordem padrão (indicada abaixo) |

Resposta de uma listagem:

```json
{
  "content": [ ... ],
  "page": 0,
  "size": 20,
  "totalElements": 42,
  "totalPages": 3
}
```

## Erros

Todo erro vem no formato **Problem Details** ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)), com
`Content-Type: application/problem+json` e a mensagem em português, pronta para mostrar a quem usa o app:

```json
{
  "type": "about:blank",
  "title": "Regra de negócio violada",
  "status": 422,
  "detail": "A data da viagem já passou.",
  "instance": "/api/v1/travel-goals"
}
```

| Status | Quando |
| --- | --- |
| 400 | Dados inválidos. Vem com `errors`, o motivo de cada campo: `{"errors": {"name": "...", "dueDay": "..."}}`. Também para ordenação por campo que não existe |
| 401 | Sem token, token vencido, e-mail ou senha errados, refresh token inválido, conta excluída (o access token dela ainda não venceu). No login com duas etapas ligadas e sem `code`, o `type` é `urn:meu-cofrinho:problem:mfa-required` |
| 403 | Senha errada numa ação que pede a senha de novo (excluir conta, ligar ou desligar duas etapas). Nunca 401, porque para o app 401 quer dizer "sessão vencida" |
| 404 | Recurso não existe ou é de outra pessoa |
| 409 | Conflito com o estado atual (ex.: já está vinculado a alguém no casal, ou a mesma compra está sendo gravada agora) |
| 411 / 413 | Corpo sem tamanho informado / corpo maior que 1 MB |
| 422 | Regra de negócio (ex.: renda anual sem o mês em que entra), ou a conta chegou ao limite de um recurso (ver [Limites](#limites)) |
| 429 | Muitas tentativas ou chamadas (login, cadastro, recuperação de senha, código do casal, renovações de sessão, chamadas por minuto) |
| 500 | Erro inesperado. A mensagem é genérica; o detalhe fica só no log |
| 503 | Recurso desligado nesta instalação (hoje, a recuperação de senha sem o envio de e-mail configurado) |

## Limites

| O quê | Limite |
| --- | --- |
| Login, cadastro e recuperação de senha | 20 chamadas a cada 15 minutos por IP, somando as quatro rotas |
| Renovação e saída (`/auth/refresh`, `/auth/logout`) | 300 chamadas a cada 15 minutos por IP, à parte do login |
| Pedido de link de senha nova | 3 por hora por e-mail; acima disso a resposta é a mesma, mas nada é enviado |
| Login com senha errada | 5 erros seguidos travam o e-mail por 15 minutos |
| Código do casal errado | 5 erros travam a pessoa por 15 minutos |
| Senha errada numa confirmação (trocar e-mail ou senha, MFA, excluir a conta) | 5 erros travam a pessoa por 15 minutos, à parte do login: errar no login não tranca quem já está logado |
| Chamadas com login | 300 por minuto por pessoa (as de `/auth` ficam de fora) |
| Renovação de sessão (`/auth/refresh`) | 20 a cada 15 minutos por pessoa; o refresh token barrado continua valendo |
| Cópia dos dados (`/account/export`) | 5 por hora por pessoa |
| Quantidade por conta | 30 cartões, 100 categorias, 1.000 compras, 200 contas fixas, 50 rendas, 50 metas de viagem e 1.000 aportes por meta. Acima: 422 "Você chegou ao limite de..." |
| Corpo da requisição | 1 MB |
| Senha | De 8 a 72 bytes (o limite do bcrypt). Acima disso, também no login e nas confirmações: 400 |
| Datas e meses | Ano de 1900 a 2200. Fora disso: 422 |
| Refresh token (`/auth/refresh`, `/auth/logout`) | Até 100 caracteres (o token tem 43). Acima disso: 400 |

## Autenticação

O access token (JWT) vale **15 minutos**. O refresh token troca por um par novo e **deixa de valer** no mesmo
instante. A sessão dura no máximo **30 dias** desde o login, por mais que seja renovada. Se um refresh token já
trocado aparecer de novo (sinal de roubo), todas as sessões da pessoa são encerradas.

Cada login abre uma **sessão** com um id próprio, que a renovação mantém. O access token leva esse id no claim
`sid`. Trocar o e-mail ou a senha e ligar ou desligar as duas etapas encerram as outras sessões (os refresh tokens delas deixam de existir) e
mantêm a de quem fez a mudança; os outros aparelhos voltam para o login quando o access token deles vencer.

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| POST | `/auth/register` | `RegisterRequest` | 201 `TokenResponse` |
| POST | `/auth/login` | `LoginRequest` | 200 `TokenResponse` |
| POST | `/auth/refresh` | `{"refreshToken": "..."}` | 200 `TokenResponse` |
| POST | `/auth/logout` | `{"refreshToken": "..."}` | 204 (token inexistente ou já revogado também é 204) |
| POST | `/auth/password-reset/request` | `{"email": "..."}` | 204, com ou sem conta no e-mail. Envia o link de senha nova. 503 enquanto o envio de e-mail estiver desligado |
| POST | `/auth/password-reset/confirm` | `{"token": "...", "newPassword": "..."}` | 204. Grava a senha nova e encerra todas as sessões. Link usado, vencido ou trocado por outro: 422 |

**RegisterRequest**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | texto | sim | até 100 caracteres |
| `email` | texto | sim | e-mail válido, até 255 |
| `password` | texto | sim | de 8 a 72 bytes |
| `categories` | lista | não | chaves de `GET /categories/defaults` para já criar essas categorias |

**LoginRequest:** `email`, `password` e, com duas etapas ligadas, `code` (os 6 dígitos do app autenticador ou um
código de recuperação).

**Recuperação de senha** (D-206): o pedido responde 204 mesmo sem conta no e-mail, para ninguém descobrir por aqui
quem usa o app. O link (`<site>/redefinir-senha?token=...`) vale **30 minutos** e uma vez só; pedir outro invalida o
anterior. O `token` tem até 100 caracteres e a `newPassword` segue as regras da senha. Trocar a senha pelo link encerra
todas as sessões e destrava o login do e-mail, mas não desliga as duas etapas: o login continua pedindo o código. No
perfil `dev`, o link sai no log da API em vez do e-mail. Fora dele, o e-mail sai por SMTP em segundo plano (D-208): o
204 não espera o envio, e uma falha no servidor de e-mail não muda a resposta (a pessoa pede de novo). Sem servidor
SMTP configurado, a rota responde 503.

**TokenResponse**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "q1Vb...",
  "tokenType": "Bearer",
  "expiresIn": 900
}
```

## Conta e verificação em duas etapas

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| GET | `/users/me` | | 200 `{id, name, email}` |
| PUT | `/account/name` | `{"name": "Ana Maria"}` | 200 `{id, name, email}` |
| PUT | `/account/email` | `{"email": "...", "password": "..."}` | 200 `{id, name, email}`. O e-mail é o login, por isso pede a senha. Encerra as sessões dos outros aparelhos; a atual continua. Senha errada: 403. E-mail de outra conta: 409 |
| PUT | `/account/password` | `{"currentPassword": "...", "newPassword": "..."}` | 204. Encerra as sessões dos outros aparelhos; a atual continua. Senha atual errada: 403. Nova igual à atual: 422 |
| GET | `/account/export` | | 200 `application/zip`: cópia dos dados (LGPD), uma planilha CSV por assunto e um `LEIA-ME.txt`. No máximo 5 por hora |
| DELETE | `/account` | `{"password": "..."}` | 204. Apaga a conta e todos os dados. Senha errada: 403 |
| GET | `/account/mfa` | | 200 `{enabled, recoveryCodesLeft}` |
| POST | `/account/mfa/setup` | `{"password": "..."}` | 200 `{secret, otpauthUri}`. Confere a senha e gera a chave para o app autenticador; ainda não liga. Senha errada: 403 |
| POST | `/account/mfa/enable` | `{"code": "123456"}` | 200 `{recoveryCodes: [...]}`. Liga com o primeiro código e devolve 10 códigos de recuperação, mostrados uma vez só. Encerra as outras sessões |
| DELETE | `/account/mfa` | `{"password": "..."}` | 204. Desliga e encerra as outras sessões. Senha errada: 403 |

## Cartões

| Método | Rota | Resposta |
| --- | --- | --- |
| POST | `/cards` | 201 `CardResponse` |
| GET | `/cards` | 200 página de `CardResponse`, por `name` |
| GET | `/cards/{id}` | 200 `CardResponse` |
| PUT | `/cards/{id}` | 200 `CardResponse` |
| DELETE | `/cards/{id}` | 204. Com compras ou contas fixas no cartão: 409 |

**CardRequest**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | texto | sim | até 50 |
| `brand` | `VISA`, `MASTERCARD`, `ELO`, `AMERICAN_EXPRESS`, `HIPERCARD`, `OTHER` | sim | |
| `creditLimit` | dinheiro | sim | maior que zero |
| `monthlyBudget` | dinheiro | não | o teto que a pessoa quer gastar por mês nesse cartão; não passa do limite |
| `dueDay` | inteiro | sim | dia do vencimento, de 1 a 31 |
| `closingDaysBeforeDue` | inteiro | sim | de 1 a 15: a fatura fecha esse número de dias antes do vencimento |

A resposta repete os campos e acrescenta o `id`. Mudar o vencimento ou o fechamento recalcula em que fatura cai
cada parcela.

## Categorias

| Método | Rota | Resposta |
| --- | --- | --- |
| GET | `/categories/defaults` | 200 `[{key, name, color}]`. **Pública:** a tela de cadastro usa para sugerir categorias |
| POST | `/categories` | 201 `CategoryResponse` |
| GET | `/categories` | 200 página de `CategoryResponse`, por `name` |
| GET | `/categories/{id}` | 200 `CategoryResponse` |
| PUT | `/categories/{id}` | 200 `CategoryResponse` |
| DELETE | `/categories/{id}` | 204. As compras e contas dela ficam sem categoria |

**CategoryRequest:** `name` (obrigatório, até 50), `color` (opcional, `#RRGGBB`) e `sharedWithCouple` (opcional):
categoria de gastos divididos, que entra no [acerto do casal](#acerto-do-mês). Sem o campo, a categoria nova não é do
casal e a que já existe continua como estava. **CategoryResponse:** `id`, `name`, `color` e `sharedWithCouple`.

## Compras

| Método | Rota | Resposta |
| --- | --- | --- |
| POST | `/purchases` | 201 `PurchaseResponse`, com as parcelas |
| GET | `/purchases` | 200 página de `PurchaseSummaryResponse`, mais recentes primeiro |
| GET | `/purchases/{id}` | 200 `PurchaseResponse` |
| PUT | `/purchases/{id}` | 200 `PurchaseResponse` (as parcelas são recalculadas) |
| DELETE | `/purchases/{id}` | 204 |

**PurchaseRequest**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `cardId` | uuid | sim | cartão da própria pessoa |
| `categoryId` | uuid | não | |
| `description` | texto | sim | até 100 |
| `totalAmount` | dinheiro | sim | maior que zero |
| `installmentCount` | inteiro | sim | de 1 a 24 |
| `purchaseDate` | data | sim | |

O valor é dividido em centavos inteiros e a sobra vai para a última parcela (R$ 100,00 em 3x: 33,33 + 33,33 +
33,34). A primeira fatura depende da data da compra e do fechamento do cartão.

```json
{
  "id": "6f1c...",
  "cardId": "a2b9...",
  "categoryId": null,
  "description": "Geladeira",
  "totalAmount": 100.00,
  "installmentCount": 3,
  "purchaseDate": "2026-12-07",
  "installments": [
    { "number": 1, "amount": 33.33, "statementMonth": "2027-01" },
    { "number": 2, "amount": 33.33, "statementMonth": "2027-02" },
    { "number": 3, "amount": 33.34, "statementMonth": "2027-03" }
  ]
}
```

**Listagem:**

- **Filtros:** `?cardId=` e `?categoryId=`, que podem ir juntos, ou `?withoutCategory=true` no lugar da categoria (os dois juntos: 422).
- **Ordenação:** só `purchaseDate`, `totalAmount` ou `description`, com `,asc` ou `,desc`. O desempate é sempre
  pelo `id`, para a rolagem infinita não repetir nem pular compras.
- **Cada item** traz ainda `installmentAmount` (valor da parcela) e `firstStatementMonth` (mês da primeira fatura).

**Idempotency-Key (opcional, só no POST):** o app gera um valor único por tentativa (um UUID, até 100 caracteres) e o
repete se precisar reenviar. A compra é criada uma vez só, e o reenvio devolve a mesma compra.

## Faturas e projeção

| Método | Rota | Resposta |
| --- | --- | --- |
| GET | `/cards/{cardId}/invoices/current` | 200 `InvoiceResponse`: a fatura que está recebendo as compras de hoje |
| GET | `/cards/{cardId}/invoices/{statementMonth}` | 200 `InvoiceResponse` de um mês (`2027-03`) |
| GET | `/invoices/current/categories` | 200 total por categoria das faturas vigentes de todos os cartões |
| GET | `/invoices/projection?months=12` | 200 as próximas faturas somadas por mês, de 1 a 24 meses (padrão 12) |

**InvoiceResponse:**

- **Identificação e datas:** `cardId`, `cardName`, `statementMonth`, `closingDate`, `dueDate`.
- **`status`:** `CLOSED` (já fechou), `OPEN` (recebendo compras) ou `FUTURE` (só parcelas de compras já feitas).
- **`total`** da fatura.
- **`budget`:** a situação do teto, `{budget, remaining, usagePercent, overBudget}`. Vem `null` sem teto.
- **`limit`:** `{creditLimit, used, available}`. O `used` soma as parcelas das faturas em aberto (a atual e as futuras) e as contas fixas do cartão que já caíram na fatura atual.
- **`items`:** cada lançamento (`PURCHASE` ou `FIXED_EXPENSE`), com o número da parcela.

**Projeção:** para cada mês, `total`, `cardsTotal`, as contas pagas fora do cartão (`otherFixedExpenses`), o teto somado
(`budget`) e o total de cada cartão (`cards`).

## Fechamento do mês

| Método | Rota | Resposta |
| --- | --- | --- |
| GET | `/reports/monthly?month=2026-11` | 200 `MonthlyReportResponse`. Sem `month`, o mês que acabou. Mês que ainda não começou: 422 |

Os totais são os da projeção: as faturas que **fecham** no mês mais as contas pagas fora do cartão. Assim o fechamento,
a projeção e o planejamento mostram o mesmo número para o mesmo mês (D-202).

```json
{
  "month": "2026-11",
  "total": 1600.00,
  "previousTotal": 1200.00,
  "cardsTotal": 600.00,
  "otherFixedExpenses": 1000.00,
  "cards": [
    { "cardId": "…", "cardName": "Nubank", "total": 600.00, "budget": 400.00, "overBudget": true }
  ],
  "categories": [
    { "categoryId": null, "categoryName": "Sem categoria", "total": 1300.00, "previousTotal": 1000.00 },
    { "categoryId": "…", "categoryName": "Mercado", "total": 300.00, "previousTotal": 200.00 }
  ],
  "saved": 150.00,
  "nextMonth": { "month": "2026-12", "total": 1200.00 }
}
```

- **`previousTotal`:** o `total` do mês anterior, para comparar.
- **`cards`:** a fatura de cada cartão que fechou no mês; `budget` é o teto (`null` sem teto).
- **`categories`:** as do mês e as do anterior juntas (a que zerou aparece com `total` 0), do maior total para o menor.
- **`saved`:** o que a pessoa guardou nas metas de viagem no mês (as dela e as divididas com ela).
- **`nextMonth`:** o que já está comprometido no mês seguinte (parcelas e contas fixas).

## Contas fixas

| Método | Rota | Resposta |
| --- | --- | --- |
| POST | `/fixed-expenses` | 201 `FixedExpenseResponse` |
| GET | `/fixed-expenses` | 200 página de `FixedExpenseResponse`, por `name` |
| GET | `/fixed-expenses/{id}` | 200 `FixedExpenseResponse` |
| PUT | `/fixed-expenses/{id}` | 200 `FixedExpenseResponse` |
| DELETE | `/fixed-expenses/{id}` | 204 |

**FixedExpenseRequest**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | texto | sim | até 50 |
| `amount` | dinheiro | sim | maior que zero |
| `dueDay` | inteiro | sim | de 1 a 31 |
| `frequency` | `MONTHLY` ou `YEARLY` | sim | |
| `dueMonth` | inteiro | só em `YEARLY` | de 1 a 12 |
| `startMonth` | `AAAA-MM` | sim | |
| `endMonth` | `AAAA-MM` | não | sem ele, não acaba |
| `cardId` | uuid | não | com cartão, entra na fatura dele; sem cartão, é paga fora (boleto, débito) |
| `categoryId` | uuid | não | |

## Renda e planejamento

| Método | Rota | Resposta |
| --- | --- | --- |
| POST | `/incomes` | 201 `IncomeResponse` |
| GET | `/incomes` | 200 página de `IncomeResponse`, por `name` |
| GET | `/incomes/{id}` | 200 `IncomeResponse` |
| PUT | `/incomes/{id}` | 200 `IncomeResponse` |
| DELETE | `/incomes/{id}` | 204 |
| GET | `/incomes/estimate?type=GROSS_SALARY&salary=6000.00` | 200 `IncomeEstimate`: a conta do salário bruto, de uma parcela do 13º ou das férias |
| GET | `/planning?months=12` | 200 `PlanningResponse`: a sobra de cada mês, de 1 a 24 meses (padrão 12) |
| PUT | `/planning/savings-goal` | 200 `SavingsGoalResponse`: cria ou troca a meta de guardar |
| DELETE | `/planning/savings-goal` | 204 (sem meta também é 204) |
| PUT | `/planning/opening-balance` | `{"amount": 1500.00}`. 200 `{amount, month}`: cria ou troca o saldo da conta no começo do mês atual. Pode ser zero ou negativo |
| DELETE | `/planning/opening-balance` | 204 (sem saldo também é 204) |

**IncomeRequest**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | texto | sim | até 50 |
| `amount` | dinheiro | sim | maior que zero: o valor líquido em `NET`; nos outros tipos, o salário bruto mensal |
| `type` | ver abaixo | não (padrão `NET`) | precisa combinar com a frequência |
| `frequency` | `MONTHLY` ou `YEARLY` | sim | |
| `paymentMonth` | inteiro | só em `YEARLY` | de 1 a 12 (ex.: 12 para a 2ª parcela do 13º) |
| `startMonth` | `AAAA-MM` | sim | |
| `endMonth` | `AAAA-MM` | não | não pode ser antes do início |
| `vacationDays` | inteiro | só em `VACATION` | de 5 a 30 |
| `soldVacationDays` | inteiro | não (padrão 0) | de 0 a 10, só em `VACATION`; com `vacationDays`, no máximo 30 |

| `type` | Frequência | O que entra no mês |
| --- | --- | --- |
| `NET` | qualquer | o próprio `amount` (PJ, autônomo, ou quem já sabe o líquido) |
| `GROSS_SALARY` | `MONTHLY` | o salário menos INSS e IR |
| `THIRTEENTH_FIRST` | `YEARLY` | metade do salário, sem desconto |
| `THIRTEENTH_SECOND` | `YEARLY` | a outra metade, menos o INSS e o IR do 13º inteiro |
| `THIRTEENTH_SINGLE` | `YEARLY` | o 13º inteiro menos INSS e IR |
| `VACATION` | `YEARLY` | o que as férias somam ao mês: terço, abono dos dias vendidos, INSS e IR a mais (ou a menos) |

Tipo que não combina com a frequência, ou dias de férias inválidos: 422.

A resposta acrescenta `netAmount` (o que entra de fato, e é ele que conta na sobra) e devolve `vacationDays` e
`soldVacationDays` nas férias (`null` nos outros tipos).

**IncomeEstimate:** `GET /incomes/estimate` recebe `type` (menos `NET`, que dá 422), `salary` (maior que zero) e, nas
férias, `vacationDays` e `soldVacationDays`. Usa as tabelas de 2026: INSS progressivo, IR com o desconto simplificado
quando vale mais (só no mensal; o 13º tem tributação exclusiva) e a redução da Lei 15.270/2025. É uma estimativa, sem
dependentes nem outros descontos.

```json
{ "grossAmount": 3000.00, "inss": 641.51, "incomeTax": 385.10, "netAmount": 1973.39,
  "vacationBonus": null, "vacationAllowance": null }
```

Nas férias (`type=VACATION&salary=6000.00&vacationDays=20&soldVacationDays=10`), `vacationBonus` é o terço dos dias de
descanso e `vacationAllowance`, o abono dos dias vendidos (com o terço deles). `inss` e `incomeTax` são a diferença
para um mês normal: o IR pode sair negativo, porque as férias têm o imposto calculado à parte.

```json
{ "grossAmount": 4000.00, "inss": 186.67, "incomeTax": -262.65, "netAmount": 4075.98,
  "vacationBonus": 1333.33, "vacationAllowance": 2666.67 }
```

**SavingsGoalRequest:** `mode` (`AMOUNT` em reais ou `PERCENT` da renda do mês) e `value` (maior que zero; até 100
no `PERCENT`).

**PlanningResponse:**

- **`savingsGoal`:** a meta de guardar, ou `null` sem meta.
- **`openingBalance`:** o saldo inicial (`amount`) e o mês em que foi informado (`month`, `AAAA-MM`), ou `null`.
- **`travelGoals`:** as metas de viagem em andamento, com `name`, `monthlyAmount` (a parcela), `lastMonth`
  (`AAAA-MM`, o último mês em que a parcela entra: o mês antes da viagem) e `shared`. Na meta dividida com o
  parceiro, `monthlyAmount` é a parte de quem pergunta (a metade).
- **`months`:** para cada mês:
  - `income`: a renda líquida;
  - `committed`: o que está comprometido (faturas que fecham no mês e contas fora do cartão);
  - `savingsTarget`: quanto a meta de guardar pede;
  - `travelSavings`: as parcelas das metas de viagem no mês. Saem da meta de guardar;
  - `generalSavings`: a poupança, o que sobra da meta depois das viagens (`savingsTarget − travelSavings`, nunca
    negativo);
  - `leftover = income − committed`;
  - `freeToSpend = leftover − travelSavings − generalSavings`. Se as viagens passam da meta, a diferença sai daqui;
  - `estimatedBalance`: o saldo do mês anterior mais `freeToSpend`, ou `null` sem saldo inicial. Se ele foi
    informado num mês que já passou, a conta começa naquele mês.

Exemplo: meta de R$ 1.000,00 e uma viagem de R$ 400,00 por mês dão `travelSavings` 400 e `generalSavings` 600. Com
meta de R$ 300,00, `generalSavings` é zero e os R$ 100,00 a mais saem do `freeToSpend`.

## Metas de viagem

A pessoa vê as próprias metas e as que o parceiro do casal dividiu com ela, enquanto os dois estiverem vinculados.
Para os outros, a meta não existe (404).

| Método | Rota | Resposta |
| --- | --- | --- |
| POST | `/travel-goals` | 201 `TravelGoalResponse` |
| GET | `/travel-goals` | 200 página de `TravelGoalResponse` (as minhas e as divididas comigo), por `travelDate` e `name` |
| GET | `/travel-goals/{id}` | 200 `TravelGoalResponse` |
| PUT | `/travel-goals/{id}` | 200 `TravelGoalResponse`. Só quem criou: o parceiro recebe 403 |
| DELETE | `/travel-goals/{id}` | 204, com os aportes dos dois. Só quem criou: o parceiro recebe 403 |
| POST | `/travel-goals/{goalId}/deposits` | 201 `{id, amount, depositDate, mine}`. O parceiro também guarda |
| GET | `/travel-goals/{goalId}/deposits` | 200 página de aportes, mais recentes primeiro |
| DELETE | `/travel-goals/{goalId}/deposits/{id}` | 204. Cada um só apaga o seu: o aporte do outro dá 403 |

**TravelGoalRequest:** `name` (até 50), `targetAmount` (maior que zero), `travelDate` (não pode ter passado; na
edição, só se a data mudar) e `shared` (opcional, padrão `false`): divide a meta com quem está vinculado a você em
`/couple`. Sem vínculo, `shared: true` dá 422 "Para dividir a meta, vincule-se a alguém em Planejar › Casal.". Editar com
`shared: false` tira a divisão. **TravelDepositRequest:** `amount` (maior que zero) e `depositDate` (não pode ser
futura). No aporte, `mine` diz se foi você quem guardou.

**TravelGoalResponse:** além dos campos enviados, traz:

- **Valores:** `saved` (soma dos aportes), `remaining` e `savedThisMonth`.
- **`monthlyAmount`:** o que falta dividido pelos meses até o mês anterior ao da viagem, arredondado para cima.
- **`monthsLeft`.**
- **`status`:** `ACTIVE`, `REACHED` (juntou tudo) ou `EXPIRED` (a data passou).
- **Divisão com o parceiro:**
  - `mine`: você criou a meta (só quem criou altera e apaga);
  - `shared`: dividida agora, e `partnerName`: com quem (o nome, nunca o e-mail). Se o casal é desfeito, a meta
    volta a ser só de quem a criou, e um parceiro novo não a herda;
  - `myMonthlyAmount`: a sua parte da parcela, arredondada para cima: a metade ou, quando os dois aceitaram dividir
    pela renda (`PUT /couple/income-split`), a proporção da renda do mês atual; sem divisão, a parcela inteira;
  - `mySharePercent`: a sua parte em porcentagem (50, ou 60 pela renda); `null` se a meta não é dividida;
  - `savedByMe` e `savedByMeThisMonth`: o que você guardou. Os aportes do parceiro continuam na meta mesmo depois
    de desfeito o casal; saem só se ele excluir a conta.

## Casal

Nenhuma rota recebe o id do parceiro: ele vem do vínculo de quem está logado. O que dá para compartilhar é o
**total gasto do mês**, que cada um decide se mostra (começa desligado), as **metas de viagem** que cada um
escolhe dividir (ver [Metas de viagem](#metas-de-viagem)) e o **acerto do mês** (abaixo). Desfazer o vínculo encerra
tudo na hora.

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| GET | `/couple` | | 200 `CoupleResponse` |
| POST | `/couple/invite` | | 201 `{code, expiresAt}`: código de uso único, válido por 24 horas. Gerar outro troca o anterior. 409 se já tiver parceiro |
| DELETE | `/couple/invite` | | 204: cancela o convite em aberto |
| POST | `/couple/join` | `{"code": "ABCD-EFGH"}` | 200 `CoupleResponse`. Aceita minúsculas e sem traço. Código errado, vencido ou já usado: 422. Depois de 5 erros: 429 |
| PUT | `/couple/sharing` | `{"shareMonthlyTotal": true}` | 200 `CoupleResponse`. 409 sem vínculo |
| PUT | `/couple/income-split` | `{"shareIncome": true}` | 200 `CoupleResponse`: aceita dividir pela renda. Só vale com os dois. 409 sem vínculo |
| GET | `/couple/settlement?month=2026-11` | | 200 `SettlementResponse`. Sem `month`, o mês atual. Mês que ainda não começou: 422. 409 sem vínculo |
| DELETE | `/couple` | | 204: desfaz o vínculo para os dois |

**CoupleResponse**

```json
{
  "linked": true,
  "partnerName": "Ana",
  "sharingMonthlyTotal": true,
  "partnerSharingMonthlyTotal": false,
  "sharingIncome": true,
  "partnerSharingIncome": false,
  "inviteExpiresAt": null,
  "month": {
    "month": "2026-12",
    "myTotal": 1200.00,
    "partnerTotal": null,
    "coupleTotal": null
  }
}
```

`partnerTotal` só vem quando o parceiro compartilha, e `coupleTotal` só quando os dois totais estão à vista. Sem
vínculo, `linked` é `false`, `month` é `null` e `inviteExpiresAt` mostra até quando vale o convite em aberto.
`sharingIncome` e `partnerSharingIncome` dizem quem aceitou dividir pela renda.

### Acerto do mês

Cada um marca as próprias categorias como "do casal" (`sharedWithCouple`). O que cada um gastou nelas no mês é o que
pagou pelos dois, com a regra de mês da projeção (faturas que fecham no mês e contas fora do cartão). Do parceiro, só
o total aparece: nem as categorias nem as compras dele.

**SettlementResponse**

```json
{
  "month": "2026-11",
  "partnerName": "Bruno",
  "myCategoriesChosen": true,
  "partnerCategoriesChosen": true,
  "myPaid": 300.00,
  "myCategories": [{ "categoryId": "…", "name": "Mercado", "total": 300.00 }],
  "partnerPaid": 100.00,
  "incomeSplitAgreed": true,
  "byIncome": true,
  "mySharePercent": 60.00,
  "myPart": 240.00,
  "partnerPart": 160.00,
  "balance": 60.00
}
```

- `partnerPaid` só vem se o parceiro marcou alguma categoria; `mySharePercent`, `myPart`, `partnerPart` e `balance`,
  só quando os dois marcaram.
- `balance` positivo: o parceiro deve a você; negativo: você deve ao parceiro. Os dois lados veem o mesmo saldo com o
  sinal trocado, e as partes somam o total pago.
- **Divisão:** meio a meio, a não ser que os dois tenham aceitado dividir pela renda (`incomeSplitAgreed`) e os dois
  tenham renda no mês (a renda líquida do planejamento). Aí `byIncome` é `true` e a parte de cada um segue a renda.
