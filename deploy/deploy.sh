#!/usr/bin/env bash
# Atualiza a API na VM. Rode no Git Bash, depois do git push:
#   deploy/deploy.sh               -> publica a main
#   deploy/deploy.sh <commit|tag>  -> publica uma versão específica: é assim que se faz rollback
# Antes de trocar a versão, faz backup do banco (as migrações da versão nova podem mudar tabelas).
# O endereço da VM fica em deploy/deploy.local (fora do Git):  DEPLOY_HOST=ubuntu@IP_DA_VM
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$here/deploy.local" ]; then
  source "$here/deploy.local"
fi
: "${DEPLOY_HOST:?Crie deploy/deploy.local com DEPLOY_HOST=ubuntu@IP_DA_VM}"
key="${DEPLOY_KEY:-$HOME/.ssh/meu_cofrinho_oracle}"
ref="${1:-origin/main}"

ssh -i "$key" "$DEPLOY_HOST" bash -s -- "$ref" <<'REMOTE'
  set -euo pipefail
  ref="$1"
  cd ~/meu-cofrinho
  git fetch --quiet origin
  git checkout --quiet --detach "$ref"
  echo "== Versão: $(git log -1 --format='%h %s')"

  cd deploy
  if [ -n "$(docker compose ps -q --status running postgres)" ]; then
    ./backup.sh
  else
    echo "== Banco ainda não está rodando: sem backup antes do deploy"
  fi

  # --wait: só termina quando todos os contêineres estão saudáveis; se a API não subir, o deploy falha aqui.
  docker compose up -d --build --wait
  docker image prune -f
  docker compose ps
REMOTE
