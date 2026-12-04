#!/usr/bin/env bash
# Backup do banco, rodado todo dia pelo cron da VM (ver setup-server.sh).
# Guarda os últimos 14 dias em ~/backups. Restaurar:
#   gunzip -c ARQUIVO.sql.gz | docker compose exec -T postgres psql -U meucofrinho -d meucofrinho
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p ~/backups
file=~/backups/meucofrinho-$(date +%F).sql.gz
docker compose exec -T postgres pg_dump -U meucofrinho -d meucofrinho | gzip > "$file"
find ~/backups -name 'meucofrinho-*.sql.gz' -mtime +14 -delete
echo "$(date -Is) backup ok: $file"
