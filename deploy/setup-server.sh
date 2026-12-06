#!/usr/bin/env bash
# Prepara a VM da Oracle (Ubuntu 24.04) uma única vez. Rode na VM, como o usuário ubuntu:
#   curl -fsSL https://raw.githubusercontent.com/ManoelitoHCM/meu-cofrinho/main/deploy/setup-server.sh | bash
# Depois: criar ~/meu-cofrinho/deploy/.env (modelo em .env.example) e subir com docker compose up -d --build.
set -euo pipefail

echo "== Fuso horário (o cron do backup usa a hora local)"
sudo timedatectl set-timezone America/Sao_Paulo

echo "== Swap de 2 GB (folga para o build do Maven rodar com a API no ar)"
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

echo "== rclone (cópia do backup para fora da VM; configurar com: rclone config)"
if ! command -v rclone >/dev/null; then
  sudo apt-get update -qq && sudo apt-get install -y -qq rclone
fi

echo "== Docker (script oficial; já traz o docker compose)"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER"

echo "== Código"
if [ ! -d ~/meu-cofrinho ]; then
  git clone https://github.com/ManoelitoHCM/meu-cofrinho.git ~/meu-cofrinho
fi

echo "== Backup diário às 03:30 e teste de restauração todo dia 1º às 04:30"
( crontab -l 2>/dev/null | grep -v -e backup.sh -e restore-test.sh || true
  echo "30 3 * * * $HOME/meu-cofrinho/deploy/backup.sh >> $HOME/backups.log 2>&1"
  echo "30 4 1 * * $HOME/meu-cofrinho/deploy/restore-test.sh >> $HOME/backups.log 2>&1" ) | crontab -

echo "Pronto. Saia e entre de novo no SSH para o grupo docker valer."
