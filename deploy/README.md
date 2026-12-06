# Operação da API

Manual de operação da API na VM (Oracle Always Free, Ubuntu 24.04): instalação, deploy, rollback,
backup, restauração, monitoramento e o que fazer em incidentes.

```
Internet ──> Caddy (80/443, HTTPS) ──> api:8080 (Spring) ──> postgres:5432
```

Só o Caddy tem portas abertas. A API e o banco só são visíveis dentro da rede do Docker.

## Primeira instalação

1. **VM:** crie a instância e libere as portas 80 e 443 na Security List da VCN. Se depois a API
   não responder de fora, confira também o firewall da própria imagem da Oracle (`sudo iptables -L`).
2. **Domínio:** aponte o domínio da API (ex.: DuckDNS) para o IP público da VM.
3. **Preparar a VM** (no SSH, uma vez):
   ```bash
   curl -fsSL https://raw.githubusercontent.com/ManoelitoHCM/meu-cofrinho/main/deploy/setup-server.sh | bash
   ```
   Instala Docker e rclone, cria swap e agenda o backup diário (03:30) e o teste de restauração mensal.
4. **Segredos:** `cp deploy/.env.example deploy/.env` e preencha. Gere cada chave assim:
   ```bash
   openssl rand -base64 24   # POSTGRES_PASSWORD, APP_DB_PASSWORD
   openssl rand -base64 32   # JWT_SECRET, MFA_ENCRYPTION_KEY
   chmod 600 deploy/.env
   ```
   **Guarde uma cópia do `.env` preenchido no gerenciador de senhas.** Sem ele não dá para
   recuperar o servidor, e sem a `MFA_ENCRYPTION_KEY` quem usa duas etapas só entra com os códigos de recuperação.
5. **Subir:**
   ```bash
   cd ~/meu-cofrinho/deploy && docker compose up -d --build --wait
   curl https://SEU_DOMINIO/actuator/health     # {"status":"UP",...}
   ```
6. **Front:** troque o `apiUrl` em `frontend/src/environments/environment.ts`, ponha a mesma origem no
   `connect-src` da CSP em `frontend/firebase.json` e publique com `npm run deploy:web`. O
   `check:release` barra a publicação se faltar um dos dois, ou se o e-mail de contato ainda for o marcador.

### Banco criado antes do usuário da API

O usuário `meucofrinho_app` (só lê e grava dados) é criado na primeira subida do Postgres. Se o banco
já existia antes do `postgres/10-app-role.sh`, rode uma vez (é seguro repetir) e reinicie a API:

```bash
docker compose exec postgres bash /docker-entrypoint-initdb.d/10-app-role.sh
docker compose up -d --wait
```

## Deploy

No Git Bash do PC, depois do `git push`:

```bash
deploy/deploy.sh              # publica a main
```

O endereço da VM fica em `deploy/deploy.local` (fora do Git): `DEPLOY_HOST=ubuntu@IP_DA_VM`. O script faz
backup do banco, troca o código, reconstrói a imagem e só termina quando tudo está saudável
(`--wait`); se a API não subir, o deploy falha ali.

## Rollback

```bash
deploy/deploy.sh <commit-ou-tag-anterior>
```

O código volta; **o banco não**: o Flyway só anda para a frente. Por isso, toda migração precisa
funcionar também com a versão anterior do código (**expandir e depois contrair**):

- Coluna nova entra opcional (ou com valor padrão); a obrigatoriedade vem numa versão seguinte.
- Renomear ou apagar coluna e tabela: primeiro uma versão que para de usar, depois outra que apaga.

Se a migração estragou dados, restaure o backup que o deploy fez antes de trocar a versão (abaixo).

## Backup

- Todo dia às 03:30 e antes de cada deploy, em `~/backups` (últimos 14 dias). Log em `~/backups.log`.
- Cada arquivo é conferido (um dump cortado no meio dá erro, não vira backup).
- **Cópia fora da VM** (`BACKUP_REMOTE`), últimos 30 dias. Configure uma vez com `rclone config`:
  1. Um remote de armazenamento (ex.: Google Drive, Backblaze B2 ou Object Storage da Oracle).
  2. Um remote do tipo **crypt** por cima dele: os arquivos sobem cifrados. Guarde a senha do crypt
     no gerenciador de senhas.
  3. No `.env`: `BACKUP_REMOTE=nome-do-crypt:meucofrinho`. Teste com `deploy/backup.sh`.
- **Aviso se o backup parar** (`BACKUP_PING_URL`): crie um check no healthchecks.io (período 1 dia,
  tolerância 2 horas) e ponha a URL de ping no `.env`. Se o ping não chegar, ele manda e-mail.

## Restaurar

**Teste** (todo dia 1º pelo cron, ou à mão): restaura num Postgres temporário, sem tocar na produção.

```bash
deploy/restore-test.sh                        # backup mais recente
deploy/restore-test.sh ~/backups/ARQUIVO.sql.gz
```

**Restauração de verdade** (apaga o banco atual):

```bash
cd ~/meu-cofrinho/deploy
docker compose stop api
docker compose exec -T postgres psql -U meucofrinho -d postgres \
  -c 'DROP DATABASE meucofrinho WITH (FORCE)' -c 'CREATE DATABASE meucofrinho OWNER meucofrinho'
gzip -dc ~/backups/ARQUIVO.sql.gz | docker compose exec -T postgres psql -q -v ON_ERROR_STOP=1 -U meucofrinho -d meucofrinho
docker compose exec postgres bash /docker-entrypoint-initdb.d/10-app-role.sh
docker compose up -d --wait
```

Backup que está só fora da VM: `rclone copy nome-do-crypt:meucofrinho/ARQUIVO.sql.gz ~/backups/`.

### A VM sumiu

1. Crie outra VM e rode os passos 1 a 3 da instalação (o domínio passa a apontar para o IP novo).
2. Recupere o `.env` do gerenciador de senhas e configure o rclone de novo (mesma senha do crypt).
3. `docker compose up -d --wait postgres`, traga o último backup com o `rclone copy` e restaure (acima).
4. `docker compose up -d --build --wait`.

## Monitoramento

- **API no ar:** monitor HTTP grátis (ex.: UptimeRobot) em `https://SEU_DOMINIO/actuator/health` a cada
  5 minutos, procurando a palavra `UP`, com alerta por e-mail.
- **Backup:** healthchecks.io (acima).
- **Logs:**
  ```bash
  docker compose logs -f api              # aplicação
  docker compose logs caddy               # acessos (IP, rota, status); o Authorization aparece como REDACTED
  # Eventos de segurança: logins bloqueados, senhas e códigos errados, roubo de sessão, limite por IP
  docker compose logs api | grep -E 'bloqueado|inválid|reutilizado|Limite de chamadas|Senha incorreta'
  ```
- **Disco:** `df -h` e `docker system df`. Os logs dos contêineres já giram sozinhos (5 x 10 MB).

## Incidentes

| Aconteceu | O que fazer |
| --- | --- |
| `JWT_SECRET` vazou | Gere outro, troque no `.env`, `docker compose up -d --wait`. Os access tokens antigos param na hora; para derrubar todas as sessões, revogue os refresh tokens (abaixo). |
| Suspeita de sessões roubadas | Revogue todos os refresh tokens: todo mundo faz login de novo. |
| Senha do banco vazou | O banco não tem porta exposta, mas troque: `ALTER ROLE meucofrinho_app PASSWORD '...'` (ou `meucofrinho`), atualize o `.env` e reinicie a API. A variável `POSTGRES_PASSWORD` só vale na criação do banco; depois, só o `ALTER ROLE` troca. |
| `MFA_ENCRYPTION_KEY` perdida | Quem usa duas etapas entra com um código de recuperação, desativa e ativa de novo (o segredo novo usa a chave nova). |
| `MFA_ENCRYPTION_KEY` e o banco vazaram juntos | Desligue as duas etapas de todos (`DELETE FROM mfa_recovery_codes; DELETE FROM mfa_settings;`), troque a chave e peça para cada pessoa ativar de novo. |
| Muitas tentativas de login de um IP | Já há limite por IP e por e-mail. Se persistir, bloqueie o IP na Security List da Oracle. |
| Alguém relatou uma falha | Ver `SECURITY.md` na raiz. |

Revogar todos os refresh tokens:

```bash
docker compose exec -T postgres psql -U meucofrinho -d meucofrinho \
  -c "UPDATE refresh_tokens SET revoked_at = now() WHERE revoked_at IS NULL"
```
