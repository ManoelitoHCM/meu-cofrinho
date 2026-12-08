# Operação da API no Azure

Manual de operação da API em produção: instalação, publicação, rollback, backup, restauração,
monitoramento e o que fazer em incidentes.

```
App e site ──HTTPS──> Container Apps: meucofrinho-api (0 a 1 réplica) ──TLS──> PostgreSQL Flexible Server
                                     └──> Log Analytics (logs por 30 dias)

GitHub Actions ──OIDC, sem senha──> Azure (só pode trocar a versão do Container App)
GitHub Container Registry: uma imagem da API por commit (ghcr.io/manoelitohcm/meu-cofrinho-api:<commit>)
```

Tudo fica no grupo de recursos `rg-meucofrinho`, na região Brasil Sul (`brazilsouth`).
API: https://meucofrinho-api.wittyflower-631239f5.brazilsouth.azurecontainerapps.io (banco: `psql-meucofrinho-fb77f9fb`).

## Custos

- **Container Apps:** cota grátis todo mês (180 mil vCPU-segundos, 360 mil GiB-segundos e 2 milhões de
  chamadas). A API dorme sem uso (zero réplicas) e só gasta enquanto acordada.
  Para acordar, leva uns 20 segundos com o CDS (D-184; eram 26 a 30 sem ele), e a tela de login já chama
  a API ao abrir (D-182). Manter uma réplica sempre ligada acaba com a espera, mas custa uns US$ 10 a 12 por
  mês com a API parada (fora da cota grátis): só ao divulgar o app.
- **PostgreSQL B1ms com 32 GB:** está entre os serviços grátis por 12 meses (até dezembro de 2027); depois, uns
  **US$ 32,50 por mês** na Brasil Sul: US$ 25,55 do processamento (US$ 0,035 por hora) e US$ 6,99 do disco
  (US$ 0,2185 por GB). O crédito de estudante não cobre isso o ano inteiro.
- **Log Analytics:** os primeiros 5 GB por mês são grátis; a API gera bem menos que isso.
- **Assinatura Azure for Students** (a usada hoje): US$ 100 de crédito por ano, sem cartão; o que não for grátis
  sai do crédito. Se o crédito acabar, os recursos param até a renovação anual ou a troca para pagamento
  conforme o uso. Ela só permite criar recursos em cinco regiões; a Brasil Sul é uma delas.
  Confira em Gerenciamento de Custos, alguns dias depois da instalação, se o banco está mesmo saindo de graça.
- **Alerta de gasto (faça uma vez):** portal › Gerenciamento de Custos › Orçamentos › Adicionar, com valor de
  US$ 5 por mês e alerta por e-mail em 80% e 100%.
- **Não ponha monitor de disponibilidade chamando a API a cada poucos minutos** (UptimeRobot e similares):
  ela nunca dormiria, e o custo passaria de US$ 30 por mês. O CI confere a API a cada publicação.

## Primeira instalação

1. **Conta:** assinatura pessoal (hoje, Azure for Students), nunca a do trabalho.
2. **Login** no Git Bash: `az login` (abre o navegador).
3. **Imagem:** faça push na `main`. O job `deploy-api` do CI publica a imagem
   `ghcr.io/manoelitohcm/meu-cofrinho-api:<commit>` e, enquanto o passo 6 não for feito, para por aí.
4. **Imagem pública:** em https://github.com/ManoelitoHCM?tab=packages, abra `meu-cofrinho-api` ›
   Package settings › Change visibility › Public. O código já é público; a imagem não tem segredo nenhum.
5. **Infraestrutura** (leva uns 10 minutos; o Docker precisa estar ligado):
   ```bash
   infra/azure-setup.sh ghcr.io/manoelitohcm/meu-cofrinho-api:$(git rev-parse origin/main)
   ```
   Cria o banco, o usuário `meucofrinho_app`, os logs, o Container App com os segredos e a identidade que o
   GitHub usa. Pode rodar de novo: o que já existe fica como está.
6. **GitHub:** em Settings › Secrets and variables › Actions › Variables, crie `AZURE_CLIENT_ID`,
   `AZURE_TENANT_ID` e `AZURE_SUBSCRIPTION_ID` com os valores que o script mostrou no fim. Não são segredos:
   o login só funciona para jobs do ambiente `production` deste repositório.
7. **Cópia da chave do MFA** no gerenciador de senhas (sem ela, quem usa duas etapas só entra com os códigos de
   recuperação):
   ```bash
   az containerapp secret show -g rg-meucofrinho -n meucofrinho-api --secret-name mfa-encryption-key --query value -o tsv
   ```
8. **Front:** troque o `apiUrl` em `frontend/src/environments/environment.ts` e o `connect-src` da CSP em
   `frontend/firebase.json` pelo endereço da API e faça push. O `check:release` confere os dois.

## Publicação do site (Firebase Hosting)

O job `deploy-web` publica o site com uma conta de serviço do Google que só mexe no Hosting. Ele fica
desligado até o passo 5. Uma vez:

1. Em https://console.cloud.google.com/iam-admin/serviceaccounts?project=meu-cofrinho-app, crie a conta de
   serviço `github-deploy` com o papel **Administrador do Firebase Hosting**.
2. Na conta criada: Chaves › Adicionar chave › JSON. O arquivo baixa no computador.
3. No GitHub: Settings › Environments › `production` › Add environment secret: nome
   `FIREBASE_SERVICE_ACCOUNT`, valor = conteúdo do JSON. **Apague o arquivo baixado.**
4. Confira o e-mail de contato em `frontend/src/app/core/contact.ts` e no `.github/SECURITY.md` (com o marcador
   `[EMAIL DE CONTATO]`, o `check:release` barra a publicação).
5. Ligue a publicação: Settings › Secrets and variables › Actions › Variables › `FIREBASE_DEPLOY_ENABLED` = `true`.

Se a chave vazar: apague-a no mesmo lugar do passo 2, crie outra e troque o segredo.

## Publicar

Automático: push na `main` que mexe em `backend/` publica a API; em `frontend/`, o site. Cada um só depois
dos próprios testes. À mão: Actions › CI/CD › Run workflow (publica os dois).

Cada publicação da API cria uma revisão no Container Apps; o tráfego só muda quando a nova sobe.
`az containerapp revision list -g rg-meucofrinho -n meucofrinho-api -o table` mostra o histórico.

## Rollback

```bash
az containerapp update -g rg-meucofrinho -n meucofrinho-api \
  --image ghcr.io/manoelitohcm/meu-cofrinho-api:<commit-anterior>
```

Ou, no GitHub, abra a execução do CI daquele commit e use Re-run no job `deploy-api`.

O código volta; **o banco não**: o Flyway só anda para a frente. Por isso, toda migração precisa
funcionar também com a versão anterior do código (**expandir e depois contrair**):

- Coluna nova entra opcional (ou com valor padrão); a obrigatoriedade vem numa versão seguinte.
- Renomear ou apagar coluna e tabela: primeiro uma versão que para de usar, depois outra que apaga.

Se a migração estragou dados, restaure o banco num ponto antes da publicação (abaixo).

## Backup e restauração

O Azure faz o backup sozinho (cópia diária mais o registro de transações) e guarda 7 dias, cifrado.
Dá para restaurar **qualquer momento** desses 7 dias, sempre num servidor novo:

```bash
az postgres flexible-server restore -g rg-meucofrinho --name psql-meucofrinho-restaurado \
  --source-server <nome-do-servidor-atual> --restore-time "2026-12-06T13:00:00Z"   # horário em UTC
```

Para usar o restaurado: troque o host na `DATABASE_URL` do Container App (portal › meucofrinho-api ›
Contêineres › Variáveis de ambiente, ou `az containerapp update --set-env-vars`). Usuários e senhas vêm
junto com a restauração. Confira o app e só então apague o servidor antigo.

**Servidor apagado por engano:** o Azure deixa recuperar em até 5 dias, pelo portal (o servidor apagado
aparece no Log de atividades do grupo de recursos; ver "restaurar servidor descartado" na documentação).
Não há trava contra exclusão no servidor porque ela também impediria apagar as regras de firewall
temporárias de "Acessar o banco".

**Teste de restauração** (uma vez por mês, uns minutos): restaure, conte as linhas de algumas tabelas
(ver "Acessar o banco") e apague o servidor restaurado (`az postgres flexible-server delete`). Enquanto ele
existir, conta como um segundo servidor.

## Acessar o banco

O banco só aceita conexões vindas do Azure (regra `0.0.0.0`). Para entrar do seu computador, libere seu IP,
entre com o dono e apague a regra no fim:

```bash
SERVER=$(az postgres flexible-server list -g rg-meucofrinho --query [0].name -o tsv)
az postgres flexible-server firewall-rule create -g rg-meucofrinho --server-name $SERVER --name meu-ip \
  --start-ip-address $(curl -s https://api.ipify.org) --end-ip-address $(curl -s https://api.ipify.org)
export PGPASSWORD=$(az containerapp secret show -g rg-meucofrinho -n meucofrinho-api --secret-name db-owner-password --query value -o tsv)
docker run --rm -it -e PGPASSWORD postgres:17 psql "host=$SERVER.postgres.database.azure.com dbname=meucofrinho user=meucofrinho sslmode=require"
az postgres flexible-server firewall-rule delete -g rg-meucofrinho --server-name $SERVER --name meu-ip --yes
```

No Git Bash, se o `docker run -it` reclamar de "not a TTY", ponha `winpty` na frente.

### Rede do banco

A regra `0.0.0.0` ("permitir serviços do Azure") libera **qualquer** recurso do Azure, inclusive de outras
assinaturas, e não só o nosso Container App. O banco continua protegido pela senha forte, pelo TLS e pelo
usuário da API sem privilégio de dono, mas a porta fica aberta para quem tem uma conta no Azure tentar.

Decisão (D-178): **fica assim enquanto o app estiver na assinatura de estudante.** A senha é aleatória (24 bytes),
a conexão exige TLS e o usuário da API não é dono das tabelas. Quando houver usuários pagantes, o caminho é a
rede privada mantendo o banco atual (opção 3a). Preços de dezembro de 2026, por mês (730 horas):

| Opção | O que muda | Custo |
| --- | --- | --- |
| 1. Firewall com os IPs de saída atuais | Só a regra do banco | US$ 0, mas os IPs podem mudar e a API perde o banco |
| 2. Firewall com IP fixo | Ambiente novo com rede própria + NAT Gateway | cerca de US$ 58 |
| 3a. Rede privada, banco atual | Ambiente novo com rede própria + *private endpoint* no banco + DNS privado | cerca de US$ 30 |
| 3b. Rede privada, banco novo | Ambiente novo + banco novo dentro da rede (copiando os dados) | cerca de US$ 22 |

- O ambiente atual não muda de rede depois de criado: as opções 2 e 3 pedem um ambiente novo, e a URL da API
  muda junto (atualizar o front e a CSP).
- A rede própria cobra um balanceador de carga (US$ 18,25) e um IP público (US$ 3,65); é quase todo o custo
  das opções 2 e 3. O *private endpoint* custa US$ 7,30, e o DNS privado, US$ 0,50.

## E-mail da senha nova

Sem configuração, a API sobe com o envio desligado e o "Esqueci minha senha" responde 503 (D-206). Para ligar
(D-208), com um serviço de e-mail transacional que aceite SMTP:

1. **No serviço de e-mail:** cadastre o domínio que envia e crie os registros SPF, DKIM e DMARC que ele indicar
   (sem eles, o e-mail cai no spam). Depois, crie uma credencial SMTP: servidor, usuário e senha, porta 587.
2. **No Azure**, no Git Bash (a senha vira segredo; o resto é variável comum):
   ```bash
   az containerapp secret set -g rg-meucofrinho -n meucofrinho-api --secrets smtp-password=<senha SMTP>
   az containerapp update -g rg-meucofrinho -n meucofrinho-api --set-env-vars \
     SPRING_MAIL_HOST=<servidor> SPRING_MAIL_USERNAME=<usuário> SPRING_MAIL_PASSWORD=secretref:smtp-password \
     MAIL_FROM=nao-responda@<domínio>
   ```
   O `update` cria uma revisão nova, que já sobe com o envio ligado. Com servidor e sem `MAIL_FROM`, a API não sobe.
   Porta diferente de 587: acrescente `SPRING_MAIL_PORT`. A conexão exige STARTTLS.
3. **Teste:** "Esqueci minha senha" no site com a sua conta. No log aparece `E-mail de senha nova enviado` ou
   `Falha ao enviar o e-mail de senha nova` (com o tipo do erro, sem o endereço).
4. **Política de privacidade:** cite o serviço como operador em `frontend/src/app/features/legal/privacy.page.ts`
   (ele recebe o e-mail e o nome de quem pede).

Para desligar: `az containerapp update -g rg-meucofrinho -n meucofrinho-api --remove-env-vars SPRING_MAIL_HOST`.

## Monitoramento

- **Logs ao vivo:** `az containerapp logs show -g rg-meucofrinho -n meucofrinho-api --follow`
- **Logs dos últimos 30 dias:** portal › meucofrinho-api › Logs. Eventos de segurança (logins bloqueados,
  senhas e códigos errados, roubo de sessão, limite por IP):
  ```
  ContainerAppConsoleLogs_CL
  | where Log_s has_any ("bloqueado", "inválid", "reutilizado", "Limite de chamadas", "Senha incorreta")
  | project TimeGenerated, Log_s
  ```
- **Gasto:** alerta de orçamento (seção Custos).
- **API no ar:** o CI confere o `/actuator/health` depois de cada publicação.

## Incidentes

Depois de trocar um segredo, reinicie a API para ela ler o valor novo:

```bash
az containerapp revision restart -g rg-meucofrinho -n meucofrinho-api \
  --revision $(az containerapp show -g rg-meucofrinho -n meucofrinho-api --query properties.latestRevisionName -o tsv)
```

| Aconteceu | O que fazer |
| --- | --- |
| `JWT_SECRET` vazou | `az containerapp secret set -g rg-meucofrinho -n meucofrinho-api --secrets jwt-secret=$(openssl rand -base64 32)` e reinicie. Os access tokens antigos param na hora; para derrubar todas as sessões, revogue os refresh tokens (abaixo). |
| Suspeita de sessões roubadas | Revogue todos os refresh tokens: todo mundo faz login de novo. |
| Senha do `meucofrinho_app` vazou | Em "Acessar o banco": `ALTER ROLE meucofrinho_app PASSWORD '<nova>';`, depois `az containerapp secret set ... --secrets db-app-password=<nova>` e reinicie. |
| Senha do dono (`meucofrinho`) vazou | `az postgres flexible-server update -g rg-meucofrinho -n <servidor> --admin-password <nova>`, depois `az containerapp secret set ... --secrets db-owner-password=<nova>` e reinicie. |
| Senha do SMTP vazou | Gere outra no serviço de e-mail e apague a antiga, depois `az containerapp secret set ... --secrets smtp-password=<nova>` e reinicie. |
| `MFA_ENCRYPTION_KEY` perdida | Ela está nos segredos do Container App e no gerenciador de senhas. Se sumiu dos dois, quem usa duas etapas entra com um código de recuperação, desativa e ativa de novo. |
| `MFA_ENCRYPTION_KEY` e o banco vazaram juntos | Desligue as duas etapas de todos (`DELETE FROM mfa_recovery_codes; DELETE FROM mfa_settings;`), troque a chave (`mfa-encryption-key`), reinicie e peça para cada pessoa ativar de novo. |
| Muitas tentativas de login de um IP | Já há limite por IP e por e-mail. Se persistir: `az containerapp ingress access-restriction set -g rg-meucofrinho -n meucofrinho-api --rule-name bloqueio-1 --ip-address <IP>/32 --action Deny`. |
| Gasto inesperado | Veja em Gerenciamento de Custos o que gastou. Para tirar a API do ar na hora: `az containerapp ingress disable -g rg-meucofrinho -n meucofrinho-api` (volta com `ingress enable --type external --target-port 8080`). |
| CI falha no "Login no Azure" com `AADSTS700213` | O *subject* do token não bate com a credencial federada. O erro mostra o *subject* recebido; rode `infra/azure-setup.sh` de novo (atualiza a credencial) ou corrija `GITHUB_OIDC_SUBJECT` no script (D-147). |
| Dados pessoais vazaram (banco, backup ou logs) | Contenha primeiro (troque as senhas e chaves acima). Se o vazamento puder causar risco ou dano relevante às pessoas, comunique a ANPD (formulário no site da ANPD) e as pessoas afetadas em **até 3 dias úteis** depois de saber (LGPD art. 48; Resolução CD/ANPD nº 15/2024). Comunicando ou não, registre o incidente (o que houve, quais dados, quantas pessoas, o que foi feito) e guarde o registro por 5 anos. |
| Alguém relatou uma falha | Ver `.github/SECURITY.md`. |

Revogar todos os refresh tokens (em "Acessar o banco"):

```sql
UPDATE refresh_tokens SET revoked_at = now() WHERE revoked_at IS NULL;
```
