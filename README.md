# Meu Cofrinho

App de controle de gastos no cartão de crédito: teto mensal, compras parceladas, projeção de 12 faturas, planejamento da sobra de cada mês metas de viagem e o total do mês compartilhado com o parceiro.

## Estrutura

```
backend/    API REST (Java 21, Spring Boot, PostgreSQL, Flyway)
frontend/   App Ionic + Angular (web e Android)
infra/      Produção no Azure: script que cria a infraestrutura e manual de operação
```

Produção: a API roda no Azure Container Apps com PostgreSQL do Azure, e o site no Firebase Hosting. O CI/CD
(`.github/workflows/ci.yml`) testa tudo e, na `main`, publica a parte que mudou.
Operação (instalação, rollback, backup, incidentes): [infra/README.md](infra/README.md).
Como relatar uma falha de segurança: [SECURITY.md](SECURITY.md).

## Pré-requisitos

- JDK 21
- Maven 3.9+
- Docker Desktop (banco local e testes de integração)
- Node 22+ (frontend)

## Rodando o backend

```bash
docker compose up -d          # sobe o Postgres local
cd backend
mvn spring-boot:run           # API em http://localhost:8080
```

Checagem de saúde: http://localhost:8080/actuator/health

Documentação interativa (só no perfil `dev`): http://localhost:8080/swagger-ui.html

Requisições de exemplo, na ordem de uso: `backend/http/meu-cofrinho.http` (cliente HTTP do IntelliJ ou extensão REST Client do VS Code).

## Rodando o frontend

```bash
cd frontend
npm install
npm start                     # http://localhost:4200
```

Com o backend rodando, crie uma conta em `/cadastro` ou entre em `/login`. A sessão sobrevive a recarregar a página (o refresh token fica no navegador; no app Android, cifrado com chave do Keystore).

Versão web publicada (só o front por enquanto; a API ainda não): https://meu-cofrinho-app.web.app

Detalhes em [frontend/README.md](frontend/README.md).

## Testes

```bash
cd backend
mvn verify                    # precisa do Docker rodando (Testcontainers)
```

## Perfis

| Perfil | Quando | Banco |
| --- | --- | --- |
| `dev` (padrão) | máquina local | Postgres do `docker-compose.yml` |
| `prod` | servidor | variáveis `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `FLYWAY_USERNAME`, `FLYWAY_PASSWORD`, `JWT_SECRET`, `MFA_ENCRYPTION_KEY` e `CORS_ALLOWED_ORIGINS` (o `infra/azure-setup.sh` configura todas) |

A API não sobe com configuração insegura: `JWT_SECRET` com menos de 32 bytes, `MFA_ENCRYPTION_KEY` com tamanho
diferente de 32 bytes ou `*` no `CORS_ALLOWED_ORIGINS`.

## Autenticação

| Método | Rota | Descrição |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Cria a conta e devolve os tokens |
| POST | `/api/v1/auth/login` | Devolve access token (15 min) e refresh token. Com duas etapas ligadas, sem o campo `code` responde 401 do tipo `urn:meu-cofrinho:problem:mfa-required` |
| POST | `/api/v1/auth/refresh` | Troca o refresh token por um par novo (o antigo deixa de valer). A sessão dura no máximo 30 dias desde o login |
| POST | `/api/v1/auth/logout` | Revoga o refresh token |
| GET | `/api/v1/users/me` | Dados do usuário logado (`Authorization: Bearer <access token>`) |
| DELETE | `/api/v1/account` | Exclui a conta e todos os dados (corpo: `{"password": "..."}`) |
| GET | `/api/v1/account/mfa` | Situação da verificação em duas etapas |
| POST | `/api/v1/account/mfa/setup` | Gera a chave para o app autenticador (ainda não liga) |
| POST | `/api/v1/account/mfa/enable` | Liga com o primeiro código e devolve 10 códigos de recuperação |
| DELETE | `/api/v1/account/mfa` | Desliga (corpo: `{"password": "..."}`) |

Login e cadastro aceitam até 20 chamadas a cada 15 minutos por IP; o login trava o e-mail depois de 5 erros seguidos.
Ações sem volta pedem a senha de novo e respondem 403 se ela estiver errada.

## Recursos

Todas as rotas exigem `Authorization: Bearer <access token>` e só enxergam os dados do usuário logado.

| Recurso | Rotas |
| --- | --- |
| Cartões | `POST/GET /api/v1/cards`, `GET/PUT/DELETE /api/v1/cards/{id}` |
| Categorias | `POST/GET /api/v1/categories`, `GET/PUT/DELETE /api/v1/categories/{id}` |
| Compras | `POST/GET /api/v1/purchases`, `GET/PUT/DELETE /api/v1/purchases/{id}` |
| Contas fixas | `POST/GET /api/v1/fixed-expenses`, `GET/PUT/DELETE /api/v1/fixed-expenses/{id}` |
| Faturas | `GET /api/v1/cards/{cardId}/invoices/current`, `GET /api/v1/cards/{cardId}/invoices/{2027-03}`, `GET /api/v1/invoices/current/categories` |
| Projeção | `GET /api/v1/invoices/projection?months=12` |
| Renda | `POST/GET /api/v1/incomes`, `GET/PUT/DELETE /api/v1/incomes/{id}` |
| Planejamento | `GET /api/v1/planning?months=12`, `PUT/DELETE /api/v1/planning/savings-goal` |
| Metas de viagem | `POST/GET /api/v1/travel-goals`, `GET/PUT/DELETE /api/v1/travel-goals/{id}`, `POST/GET /api/v1/travel-goals/{id}/deposits`, `DELETE /api/v1/travel-goals/{id}/deposits/{depositId}` |
| Casal | `GET/DELETE /api/v1/couple`, `POST/DELETE /api/v1/couple/invite`, `POST /api/v1/couple/join`, `PUT /api/v1/couple/sharing` |

Listagens aceitam `?page=0&size=20&sort=name,asc` (máximo de 100 itens por página).
Compras aceitam também `?cardId=`, `?categoryId=` ou `?withoutCategory=true`, ordenação só por `purchaseDate`, `totalAmount` ou `description` (com desempate pelo `id`) e o header opcional `Idempotency-Key` no POST.

Gerar `JWT_SECRET` e `MFA_ENCRYPTION_KEY` para produção (32 bytes em Base64, um diferente para cada):

```bash
openssl rand -base64 32
```
