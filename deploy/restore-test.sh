#!/usr/bin/env bash
# Testa um backup de verdade: restaura num Postgres temporário e mostra o que voltou.
# Backup que nunca foi restaurado não é backup. O cron roda todo dia 1º (ver setup-server.sh).
#   deploy/restore-test.sh                      -> testa o backup mais recente
#   deploy/restore-test.sh ARQUIVO.sql.gz       -> testa um arquivo específico
set -euo pipefail

file="${1:-$(ls -t ~/backups/meucofrinho-*.sql.gz | head -n 1)}"
name=meucofrinho-restore-test

echo "== Restaurando $file num Postgres temporário (não mexe no banco de produção)"
docker run -d --rm --name "$name" \
  -e POSTGRES_USER=meucofrinho -e POSTGRES_DB=meucofrinho -e POSTGRES_PASSWORD=restore-test \
  postgres:17 > /dev/null
trap 'docker stop "$name" > /dev/null' EXIT

# O Postgres da imagem sobe duas vezes na primeira vez (inicialização e depois para valer).
until docker logs "$name" 2>&1 | grep -q 'init process complete'; do sleep 1; done
until docker exec "$name" pg_isready -q -U meucofrinho -d meucofrinho; do sleep 1; done

# O dump traz as permissões do usuário da API: ele precisa existir antes.
docker exec "$name" psql -q -U meucofrinho -d meucofrinho -c 'CREATE ROLE meucofrinho_app'
gzip -dc "$file" | docker exec -i "$name" psql -q -v ON_ERROR_STOP=1 -U meucofrinho -d meucofrinho > /dev/null

docker exec "$name" psql -U meucofrinho -d meucofrinho -c "
  SELECT (SELECT max(version) FROM flyway_schema_history WHERE success) AS ultima_migracao,
         (SELECT count(*) FROM users)                                   AS usuarios,
         (SELECT count(*) FROM cards)                                   AS cartoes,
         (SELECT count(*) FROM purchases)                               AS compras,
         (SELECT count(*) FROM fixed_expenses)                          AS contas_fixas;"
echo "$(date -Is) restauração ok: $file"
