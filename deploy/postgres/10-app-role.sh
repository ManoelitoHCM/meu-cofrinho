#!/usr/bin/env bash
# Cria (ou atualiza) o usuário do banco que a API usa no dia a dia: meucofrinho_app.
# Ele só lê e grava dados (SELECT, INSERT, UPDATE, DELETE). Não cria, altera nem apaga tabelas:
# isso fica com o dono (meucofrinho), que só as migrações do Flyway usam. Princípio do menor privilégio.
#
# Roda sozinho na primeira subida do Postgres (pasta /docker-entrypoint-initdb.d).
# Num banco que já existia, rode uma vez à mão (é seguro repetir):
#   docker compose exec postgres bash /docker-entrypoint-initdb.d/10-app-role.sh
set -euo pipefail

: "${APP_DB_PASSWORD:?defina APP_DB_PASSWORD no .env}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set app_password="$APP_DB_PASSWORD" --set db="$POSTGRES_DB" --set owner="$POSTGRES_USER" <<'SQL'
SELECT 'CREATE ROLE meucofrinho_app LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'meucofrinho_app')
\gexec
ALTER ROLE meucofrinho_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';

GRANT CONNECT ON DATABASE :"db" TO meucofrinho_app;
GRANT USAGE ON SCHEMA public TO meucofrinho_app;
REVOKE CREATE ON SCHEMA public FROM meucofrinho_app;

-- Tabelas que já existem...
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO meucofrinho_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO meucofrinho_app;
-- ...e as que as próximas migrações (rodadas pelo dono) criarem.
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO meucofrinho_app;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO meucofrinho_app;
SQL

echo "Usuário meucofrinho_app pronto."
