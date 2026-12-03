# Meu Cofrinho

App de controle de gastos no cartão de crédito: teto mensal, compras parceladas e projeção de 12 faturas.

## Estrutura

```
backend/    API REST (Java 21, Spring Boot, PostgreSQL, Flyway)
frontend/   Angular (fase 2)
```

## Pré-requisitos

- JDK 21
- Maven 3.9+
- Docker Desktop (banco local e testes de integração)

## Rodando o backend

```bash
docker compose up -d          # sobe o Postgres local
cd backend
mvn spring-boot:run           # API em http://localhost:8080
```

Checagem de saúde: http://localhost:8080/actuator/health

## Testes

```bash
cd backend
mvn verify                    # precisa do Docker rodando (Testcontainers)
```

## Perfis

| Perfil | Quando | Banco |
| --- | --- | --- |
| `dev` (padrão) | máquina local | Postgres do `docker-compose.yml` |
| `prod` | servidor | variáveis `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` |
