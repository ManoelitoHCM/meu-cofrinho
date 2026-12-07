#!/usr/bin/env bash
# Cria (ou confere) a infraestrutura da API no Azure: banco, logs, Container App e a identidade
# que o GitHub Actions usa para publicar. Seguro repetir: o que já existe fica como está, e os
# segredos só são gerados quando o Container App ainda não existe. Manual em infra/README.md.
#
# Pré-requisitos: Azure CLI com login feito (az login), Docker ligado (roda o psql) e a imagem da API
# publicada e pública no GitHub Container Registry (o CI publica a cada push na main).
#
# Uso, no Git Bash, a partir da raiz do repositório:
#   infra/azure-setup.sh ghcr.io/manoelitohcm/meu-cofrinho-api:<commit>
set -euo pipefail

IMAGE="${1:?informe a imagem: infra/azure-setup.sh ghcr.io/manoelitohcm/meu-cofrinho-api:<commit>}"

LOCATION="${LOCATION:-brazilsouth}"
RESOURCE_GROUP="rg-meucofrinho"
LOG_WORKSPACE="log-meucofrinho"
CONTAINER_ENV="cae-meucofrinho"
APP_NAME="meucofrinho-api"
DEPLOY_IDENTITY="id-meucofrinho-github"
# Como o repositório aparece no token do GitHub Actions: nome@id da conta e do repositório (D-147).
# Os ids vêm de https://api.github.com/repos/ManoelitoHCM/meu-cofrinho (campos owner.id e id).
GITHUB_OIDC_SUBJECT="repo:ManoelitoHCM@107510463/meu-cofrinho@1482546285:environment:production"
DB_NAME="meucofrinho"
DB_OWNER="meucofrinho"   # dono das tabelas: só o Flyway usa (o usuário do dia a dia é o meucofrinho_app)
CORS_ALLOWED_ORIGINS="https://meu-cofrinho-app.web.app,https://meu-cofrinho-app.firebaseapp.com,https://localhost,capacitor://localhost"

SUBSCRIPTION_ID=$(az account show --query id -o tsv)
TENANT_ID=$(az account show --query tenantId -o tsv)
# O nome do servidor vira endereço (*.postgres.database.azure.com) e precisa ser único no mundo todo.
DB_SERVER="psql-meucofrinho-${SUBSCRIPTION_ID:0:8}"
DB_HOST="$DB_SERVER.postgres.database.azure.com"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# Sem isso, o Git Bash do Windows troca caminhos como /subscriptions/... por C:/Program Files/Git/...
export MSYS_NO_PATHCONV=1

step() { printf '\n==> %s\n' "$*"; }
quietly() { "$@" --only-show-errors >/dev/null 2>&1; }
# Senha do banco: o Azure exige 3 de 4 tipos de caractere (maiúscula, minúscula, número, símbolo).
db_password() { openssl rand -base64 24 | tr '+/' '-_'; }
# Chaves do JWT e do MFA: 32 bytes aleatórios em Base64 (D-128).
key_32_bytes() { openssl rand -base64 32; }
psql_in_docker() {  # psql_in_docker <senha> <banco> [args do psql...]
  local password="$1" database="$2"; shift 2
  docker run --rm -i -e PGPASSWORD="$password" postgres:17 \
    psql "host=$DB_HOST port=5432 dbname=$database user=$DB_OWNER sslmode=require" -v ON_ERROR_STOP=1 "$@"
}

step "Conferindo a imagem $IMAGE"
if ! docker manifest inspect "$IMAGE" >/dev/null 2>&1; then
  echo "A imagem não existe ou não é pública. Em github.com/ManoelitoHCM?tab=packages, abra meu-cofrinho-api"
  echo "› Package settings › Change visibility › Public. Ela é publicada pelo CI a cada push na main."
  exit 1
fi

step "Registrando os serviços do Azure usados (só demora na primeira vez)"
az extension add --name containerapp --upgrade --only-show-errors
for namespace in Microsoft.App Microsoft.OperationalInsights Microsoft.DBforPostgreSQL Microsoft.ManagedIdentity; do
  az provider register --namespace "$namespace" --wait --only-show-errors
done

step "Grupo de recursos $RESOURCE_GROUP ($LOCATION)"
az group create --name "$RESOURCE_GROUP" --location "$LOCATION" --only-show-errors >/dev/null

APP_EXISTS=false
quietly az containerapp show -g "$RESOURCE_GROUP" -n "$APP_NAME" && APP_EXISTS=true

if [ "$APP_EXISTS" = false ]; then
  # Segredos novos, só na criação. Ficam guardados como segredos do Container App (portal ›
  # meucofrinho-api › Segredos). Copie a MFA_ENCRYPTION_KEY para o gerenciador de senhas (infra/README.md).
  DB_OWNER_PASSWORD=$(db_password)
  DB_APP_PASSWORD=$(db_password)
  JWT_SECRET=$(key_32_bytes)
  MFA_ENCRYPTION_KEY=$(key_32_bytes)
fi

step "PostgreSQL $DB_SERVER (B1ms, 32 GB, backup de 7 dias)"
if quietly az postgres flexible-server show -g "$RESOURCE_GROUP" -n "$DB_SERVER"; then
  echo "Já existe."
  if [ "$APP_EXISTS" = false ]; then
    # Instalação interrompida no meio: a senha antiga do dono não foi guardada em lugar nenhum. Troca.
    az postgres flexible-server update -g "$RESOURCE_GROUP" -n "$DB_SERVER" \
      --admin-password "$DB_OWNER_PASSWORD" --only-show-errors >/dev/null
  fi
else
  # --public-access 0.0.0.0: aceita conexões de qualquer serviço do Azure, inclusive de outras assinaturas,
  # e não só do nosso Container App. O que protege é a senha forte e o TLS (ver "Rede do banco" no infra/README.md).
  az postgres flexible-server create -g "$RESOURCE_GROUP" -n "$DB_SERVER" -l "$LOCATION" \
    --tier Burstable --sku-name Standard_B1ms --storage-size 32 --version 17 \
    --admin-user "$DB_OWNER" --admin-password "$DB_OWNER_PASSWORD" \
    --public-access 0.0.0.0 --backup-retention 7 \
    --yes --only-show-errors >/dev/null
fi

if [ "$APP_EXISTS" = false ]; then
  step "Banco $DB_NAME e usuário meucofrinho_app"
  # Libera o IP deste computador só enquanto o script roda.
  MY_IP=$(curl -fsS https://api.ipify.org)
  az postgres flexible-server firewall-rule create -g "$RESOURCE_GROUP" --server-name "$DB_SERVER" \
    --name setup-local --start-ip-address "$MY_IP" --end-ip-address "$MY_IP" --only-show-errors >/dev/null
  trap 'az postgres flexible-server firewall-rule delete -g "$RESOURCE_GROUP" --server-name "$DB_SERVER" --name setup-local --yes --only-show-errors' EXIT

  # O banco é criado pelo dono, que assim também é dono do schema public e pode criar as tabelas.
  psql_in_docker "$DB_OWNER_PASSWORD" postgres <<SQL
SELECT 'CREATE DATABASE $DB_NAME' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$DB_NAME')
\gexec
SQL
  psql_in_docker "$DB_OWNER_PASSWORD" "$DB_NAME" \
    --set app_password="$DB_APP_PASSWORD" --set db="$DB_NAME" --set owner="$DB_OWNER" < "$ROOT_DIR/infra/app-role.sql"
fi

step "Logs (Log Analytics, 30 dias)"
quietly az monitor log-analytics workspace show -g "$RESOURCE_GROUP" -n "$LOG_WORKSPACE" ||
  az monitor log-analytics workspace create -g "$RESOURCE_GROUP" -n "$LOG_WORKSPACE" -l "$LOCATION" \
    --retention-time 30 --only-show-errors >/dev/null

step "Ambiente do Container Apps $CONTAINER_ENV"
if ! quietly az containerapp env show -g "$RESOURCE_GROUP" -n "$CONTAINER_ENV"; then
  LOG_ID=$(az monitor log-analytics workspace show -g "$RESOURCE_GROUP" -n "$LOG_WORKSPACE" --query customerId -o tsv)
  LOG_KEY=$(az monitor log-analytics workspace get-shared-keys -g "$RESOURCE_GROUP" -n "$LOG_WORKSPACE" \
    --query primarySharedKey -o tsv)
  az containerapp env create -g "$RESOURCE_GROUP" -n "$CONTAINER_ENV" -l "$LOCATION" \
    --logs-workspace-id "$LOG_ID" --logs-workspace-key "$LOG_KEY" --only-show-errors >/dev/null
fi

step "Container App $APP_NAME"
if [ "$APP_EXISTS" = true ]; then
  echo "Já existe. A imagem é trocada pelo CI a cada push na main."
else
  # 0,5 vCPU e 1 GB; de 0 a 1 réplica: dorme quando ninguém usa (D-140) e nunca roda duas cópias,
  # porque os limites de login ficam na memória (D-114).
  az containerapp create -g "$RESOURCE_GROUP" -n "$APP_NAME" --environment "$CONTAINER_ENV" \
    --image "$IMAGE" --ingress external --target-port 8080 \
    --cpu 0.5 --memory 1.0Gi --min-replicas 0 --max-replicas 1 \
    --secrets "db-app-password=$DB_APP_PASSWORD" "db-owner-password=$DB_OWNER_PASSWORD" \
      "jwt-secret=$JWT_SECRET" "mfa-encryption-key=$MFA_ENCRYPTION_KEY" \
    --env-vars SPRING_PROFILES_ACTIVE=prod \
      "DATABASE_URL=jdbc:postgresql://$DB_HOST:5432/$DB_NAME?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory" \
      DATABASE_USERNAME=meucofrinho_app DATABASE_PASSWORD=secretref:db-app-password \
      "FLYWAY_USERNAME=$DB_OWNER" FLYWAY_PASSWORD=secretref:db-owner-password \
      JWT_SECRET=secretref:jwt-secret MFA_ENCRYPTION_KEY=secretref:mfa-encryption-key \
      "CORS_ALLOWED_ORIGINS=$CORS_ALLOWED_ORIGINS" "JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=75" \
    --only-show-errors >/dev/null
fi
APP_ID=$(az containerapp show -g "$RESOURCE_GROUP" -n "$APP_NAME" --query id -o tsv)
FQDN=$(az containerapp show -g "$RESOURCE_GROUP" -n "$APP_NAME" --query properties.configuration.ingress.fqdn -o tsv)

step "Identidade do GitHub Actions (login sem senha)"
quietly az identity show -g "$RESOURCE_GROUP" -n "$DEPLOY_IDENTITY" ||
  az identity create -g "$RESOURCE_GROUP" -n "$DEPLOY_IDENTITY" -l "$LOCATION" --only-show-errors >/dev/null
CLIENT_ID=$(az identity show -g "$RESOURCE_GROUP" -n "$DEPLOY_IDENTITY" --query clientId -o tsv)
PRINCIPAL_ID=$(az identity show -g "$RESOURCE_GROUP" -n "$DEPLOY_IDENTITY" --query principalId -o tsv)
# Só jobs do ambiente "production" deste repositório conseguem entrar com ela.
# O "create" também atualiza a credencial, se ela já existir.
az identity federated-credential create -g "$RESOURCE_GROUP" --identity-name "$DEPLOY_IDENTITY" \
  -n github-production --issuer https://token.actions.githubusercontent.com \
  --subject "$GITHUB_OIDC_SUBJECT" --audiences api://AzureADTokenExchange \
  --only-show-errors >/dev/null
# Pode alterar só o Container App: nem o banco, nem o resto da assinatura.
if [ -z "$(az role assignment list --assignee "$PRINCIPAL_ID" --scope "$APP_ID" --role Contributor --query '[0].id' -o tsv)" ]; then
  az role assignment create --assignee-object-id "$PRINCIPAL_ID" --assignee-principal-type ServicePrincipal \
    --role Contributor --scope "$APP_ID" --only-show-errors >/dev/null
fi

cat <<EOF

Pronto. API: https://$FQDN
(a primeira chamada acorda a API e pode levar uns segundos: curl https://$FQDN/actuator/health)

No GitHub, em Settings › Secrets and variables › Actions › Variables, crie:
  AZURE_CLIENT_ID=$CLIENT_ID
  AZURE_TENANT_ID=$TENANT_ID
  AZURE_SUBSCRIPTION_ID=$SUBSCRIPTION_ID
EOF
