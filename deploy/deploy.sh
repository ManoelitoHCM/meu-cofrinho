#!/usr/bin/env bash
# Atualiza a API na VM com o que está na main do GitHub. Rode no Git Bash, depois do git push:
#   deploy/deploy.sh
# O endereço da VM fica em deploy/deploy.local (fora do Git):  DEPLOY_HOST=ubuntu@IP_DA_VM
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$here/deploy.local" ]; then
  source "$here/deploy.local"
fi
: "${DEPLOY_HOST:?Crie deploy/deploy.local com DEPLOY_HOST=ubuntu@IP_DA_VM}"
key="${DEPLOY_KEY:-$HOME/.ssh/meu_cofrinho_oracle}"

ssh -i "$key" "$DEPLOY_HOST" '
  set -e
  cd ~/meu-cofrinho
  git pull --ff-only
  cd deploy
  docker compose up -d --build
  docker image prune -f
  docker compose ps
'
