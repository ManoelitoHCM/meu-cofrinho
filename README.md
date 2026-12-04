# Meu Cofrinho

App de controle de gastos no cartão de crédito: teto mensal, compras parceladas e projeção de 12 faturas.

## Estrutura

```
backend/    API REST (Java 21, Spring Boot, PostgreSQL, Flyway)
frontend/   App Ionic + Angular (web e Android)
```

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
| `prod` | servidor | variáveis `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `JWT_SECRET` e `CORS_ALLOWED_ORIGINS` |

## Autenticação

| Método | Rota | Descrição |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Cria a conta e devolve os tokens |
| POST | `/api/v1/auth/login` | Devolve access token (15 min) e refresh token (30 dias) |
| POST | `/api/v1/auth/refresh` | Troca o refresh token por um par novo (o antigo deixa de valer) |
| POST | `/api/v1/auth/logout` | Revoga o refresh token |
| GET | `/api/v1/users/me` | Dados do usuário logado (`Authorization: Bearer <access token>`) |

## Recursos

Todas as rotas exigem `Authorization: Bearer <access token>` e só enxergam os dados do usuário logado.

| Recurso | Rotas |
| --- | --- |
| Cartões | `POST/GET /api/v1/cards`, `GET/PUT/DELETE /api/v1/cards/{id}` |
| Categorias | `POST/GET /api/v1/categories`, `GET/PUT/DELETE /api/v1/categories/{id}` |
| Compras | `POST/GET /api/v1/purchases`, `GET/PUT/DELETE /api/v1/purchases/{id}` |
| Contas fixas | `POST/GET /api/v1/fixed-expenses`, `GET/PUT/DELETE /api/v1/fixed-expenses/{id}` |
| Faturas | `GET /api/v1/cards/{cardId}/invoices/current`, `GET /api/v1/cards/{cardId}/invoices/{2027-03}` |
| Projeção | `GET /api/v1/invoices/projection?months=12` |

Listagens aceitam `?page=0&size=20&sort=name,asc` (máximo de 100 itens por página).
Compras aceitam também `?cardId=` e o header opcional `Idempotency-Key` no POST.

Gerar um `JWT_SECRET` para produção (32 bytes em Base64):

```bash
openssl rand -base64 32
```
