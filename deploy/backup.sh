#!/usr/bin/env bash
# Backup do banco, rodado todo dia pelo cron da VM (ver setup-server.sh) e antes de cada deploy.
# Guarda os últimos 14 dias em ~/backups e, na cópia de fora (opcional), os últimos 30.
# Restaurar e testar a restauração: ver deploy/README.md.
#
# Opcionais no .env:
#   BACKUP_REMOTE    copia o arquivo para fora da VM com o rclone (se a VM sumir, o backup não some junto)
#   BACKUP_PING_URL  avisa um monitor (ex.: healthchecks.io) a cada backup que deu certo
set -euo pipefail
cd "$(dirname "$0")"
set -a
source ./.env
set +a

mkdir -p ~/backups
chmod 700 ~/backups
file=~/backups/meucofrinho-$(date +%F_%H%M).sql.gz

docker compose exec -T postgres pg_dump -U meucofrinho -d meucofrinho | gzip > "$file"
chmod 600 "$file"

# Um dump cortado no meio não conta como backup: o pg_dump termina sempre com esta linha.
if ! gzip -dc "$file" | tail -n 5 | grep -q 'PostgreSQL database dump complete'; then
  echo "$(date -Is) ERRO: backup incompleto: $file" >&2
  exit 1
fi

find ~/backups -name 'meucofrinho-*.sql.gz' -mtime +14 -delete

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy "$file" "$BACKUP_REMOTE"
  # Também fora da VM os backups não ficam para sempre: a política de privacidade promete que
  # os dados de uma conta excluída somem dos backups em até 30 dias.
  rclone delete --min-age 30d --include 'meucofrinho-*.sql.gz' "$BACKUP_REMOTE"
fi
if [ -n "${BACKUP_PING_URL:-}" ]; then
  curl -fsS -m 10 --retry 3 "$BACKUP_PING_URL" > /dev/null
fi

echo "$(date -Is) backup ok: $file"
