-- Cria (ou atualiza a senha de) meucofrinho_app, o usuário que a API usa no dia a dia (D-122).
-- Ele só lê e grava dados (SELECT, INSERT, UPDATE, DELETE). Não cria, altera nem apaga tabelas:
-- isso fica com o dono (:owner), que só as migrações do Flyway usam. Princípio do menor privilégio.
--
-- Rodado pelo infra/azure-setup.sh, conectado como o dono, com as variáveis app_password, db e owner.
-- É seguro repetir.

SELECT 'CREATE ROLE meucofrinho_app LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'meucofrinho_app')
\gexec
-- No Azure o dono não é superusuário: não dá para mexer em SUPERUSER e afins, mas o CREATE ROLE
-- acima já nasce sem eles (NOSUPERUSER, NOCREATEDB, NOCREATEROLE).
ALTER ROLE meucofrinho_app WITH LOGIN PASSWORD :'app_password';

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
