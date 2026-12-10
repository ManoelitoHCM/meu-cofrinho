# Cabe no Cartão

[![CI/CD](https://github.com/ManoelitoHCM/meu-cofrinho/actions/workflows/ci.yml/badge.svg)](https://github.com/ManoelitoHCM/meu-cofrinho/actions/workflows/ci.yml)

Controle de gastos no cartão de crédito para quem parcela. Você lança a compra uma vez e o app mostra onde cada
parcela cai, quanto da fatura já está comprometido nos próximos meses e quanto sobra do salário depois de tudo.

**Site:** https://meu-cofrinho-app.web.app · **Android:** em preparação para a Play Store

## O que o app faz

- **Cartões:**
  - Limite, teto mensal de gastos, dia do vencimento e quantos dias antes dele a fatura fecha.
  - A fatura do mês com cada lançamento, o limite usado e quanto falta para o teto.
- **Compras parceladas:**
  - Até 24 vezes, com a prévia das parcelas antes de salvar.
  - Filtro por cartão e categoria, ordenação por data, valor ou nome, e o total por categoria.
- **Cabe no cartão?** Simula uma compra parcelada antes de comprar: o limite, o teto do cartão e o que sobra do planejamento em cada mês das parcelas. Se couber, lança a compra já preenchida.
- **Importar a fatura:** o arquivo CSV ou OFX do banco é lido no próprio aparelho, com a prévia antes de salvar. Parcelas ("2/10") viram a compra inteira, e as compras já lançadas não se repetem.
- **Melhor cartão para comprar hoje:** com dois cartões ou mais, o Início mostra qual dá mais prazo para pagar e quanto ainda cabe no teto de cada um.
- **Ferramentas grátis, sem conta:** a [calculadora do melhor dia de compra](https://meu-cofrinho-app.web.app/melhor-dia-de-compra), com até 5 cartões, e o [simulador de compra parcelada](https://meu-cofrinho-app.web.app/simulador-de-compra-parcelada), com a mesma conta do "Cabe no cartão?". Tudo calculado no próprio aparelho.
- **Lembretes no celular:** a fatura fecha amanhã, vence em 3 dias e o dia de guardar, por notificação local (sem servidor e sem valores na tela de bloqueio).
- **Fechamento do mês:** quanto saiu comparado ao mês anterior e ao teto de cada cartão, por categoria, quanto foi guardado e o que já está comprometido no mês seguinte. "Enviar pelo WhatsApp" manda um resumo só com totais.
- **Projeção:** as próximas 12 faturas somadas mês a mês, com as contas fixas e o que o planejamento separa para guardar. Tocar num mês abre os lançamentos dele.
- **Contas fixas:** mensais ou anuais, no cartão ou pagas fora dele (boleto, débito).
- **Planejamento:**
  - Renda líquida, ou o salário bruto de CLT, com INSS e IR descontados pelas tabelas de 2026.
  - 13º por parcela (1ª, 2ª ou única) e férias com o terço e o abono dos dias vendidos, calculados pelo salário bruto.
  - Meta de guardar dividida entre as viagens e a poupança, a sobra de cada mês e um simulador de juros compostos.
  - Saldo inicial da conta, para estimar o saldo no fim de cada mês e avisar quando ele ficaria negativo.
- **Metas de viagem:** valor, data e aportes. A parcela de cada mês sai da meta de guardar.
- **Casal:** vínculo por código de convite. Cada um decide se mostra o próprio total gasto no mês e quais metas de viagem divide com o outro. O acerto do mês soma o que cada um gastou nas categorias "do casal" e diz quem deve a quem, meio a meio ou pela renda (só com o aceite dos dois, e as metas de viagem seguem a mesma proporção). Do outro, só aparecem totais.
- **Conta:**
  - Troca de nome, e-mail e senha (e-mail e senha pedem a senha atual; trocar a senha tira os outros aparelhos da conta).
  - "Esqueci minha senha" com link de uso único por e-mail, que vale 30 minutos, enviado por SMTP em segundo plano (em produção, liga quando o serviço de e-mail for configurado).
  - Verificação em duas etapas (app autenticador).
  - Cópia dos dados em planilhas (LGPD) e exclusão da conta com todos os dados.
  - Funciona como PWA e como app Android.

## Arquitetura

```mermaid
flowchart LR
    android["App Android<br/>(Capacitor)"] -- "HTTPS + JWT" --> api
    web["Site<br/>(Firebase Hosting)"] -- "HTTPS + JWT" --> api
    api["API Spring Boot<br/>(Azure Container Apps)"] --> db[("PostgreSQL 17<br/>(Azure)")]
    ci["GitHub Actions"] -- "imagem no GHCR" --> api
    ci -- "build do site" --> web
```

O backend é um **monólito modular**: um pacote por domínio (`card`, `purchase`, `invoice`, `planning`, `travel`,
`couple`...), com as fronteiras entre eles verificadas por teste (Spring Modulith). As compras usam Ports & Adapters,
porque concentram a regra mais delicada (parcelas e ciclo da fatura); o resto segue o caminho simples
controller → service → repository.

| Camada | Tecnologias |
| --- | --- |
| Backend | Java 25, Spring Boot 4, Spring Security (JWT), Spring Data JPA, Spring Modulith, Flyway, PostgreSQL 17, springdoc (OpenAPI) |
| Frontend | Angular 22 (standalone, zoneless, signals, `resource()`), Ionic 9, Capacitor 9, cliente da API gerado do OpenAPI |
| Testes | JUnit 5, Testcontainers (PostgreSQL de verdade), MockMvcTester, Vitest, Playwright para checagem no navegador |
| Infra | Docker, Azure Container Apps, Azure Database for PostgreSQL, Firebase Hosting, GitHub Actions (login no Azure por OIDC, sem senha guardada), Dependabot |

## Destaques técnicos

- **Dinheiro sempre em `BigDecimal`**, com uma regra só de arredondamento. As parcelas são divididas em centavos inteiros e a sobra vai para a última.
- **O tempo vem de um `Clock` injetado** (fuso de São Paulo): as regras de fatura e de projeção são testadas em qualquer data.
- **Contrato primeiro:**
  - A API gera o OpenAPI e o front gera dele o cliente TypeScript.
  - Mudou um campo, o compilador do front acusa.
- **Segurança:**
  - Access token de 15 minutos e refresh token girado a cada uso, com detecção de reuso. A sessão dura no máximo 30 dias.
  - Verificação em duas etapas com segredo cifrado (AES-GCM). Ligar pede a senha, e ligar ou desligar encerra as sessões dos outros aparelhos.
  - Limites de tentativa por e-mail e por IP, de chamadas por pessoa e de quantidade por conta. Toda consulta é filtrada pelo dono, e o id de outra pessoa dá 404.
  - Recuperação de senha sem revelar quem tem conta: a resposta é a mesma, o banco guarda só o hash do link, e usar o link encerra todas as sessões.
  - Testes de ataque: token forjado, vencido ou adulterado, SQL injection, mass assignment e vazamento de dados internos.
  - Cada recurso tem testes de acesso aos dados de outra conta.
  - CSP sem script inline no site. No Android, o refresh token é cifrado com chave do Keystore.
- **Cópia dos dados (LGPD):** cada módulo exporta só o que é dele, por uma interface comum (`UserDataExporter`), e o módulo de conta junta as planilhas num ZIP. Nenhum módulo lê as tabelas dos outros.
- **Subida rápida com a API dormindo:** a imagem traz um arquivo CDS (Class Data Sharing) gerado no build, e a API sobe em cerca de 20 segundos em vez de 30.
- **Banco versionado** com Flyway e regras de integridade no próprio banco: o vínculo do casal, por exemplo, só existe com as duas linhas, garantidas por uma chave estrangeira adiada.
- **Publicação contínua:**
  - Todo push roda os testes.
  - Na `main`, só a parte que mudou é publicada: a API como imagem no GHCR e o site no Firebase.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [backend/API.md](backend/API.md) | Todas as rotas da API, formatos, erros e limites |
| [frontend/README.md](frontend/README.md) | Scripts do front, cliente gerado, PWA, Android e publicação do site |
| [frontend/PLAY_STORE.md](frontend/PLAY_STORE.md) | Passo a passo da publicação na Play Store |
| [infra/README.md](infra/README.md) | Produção no Azure: instalação, custos, rollback, backup e incidentes |
| [.github/SECURITY.md](.github/SECURITY.md) | Como relatar uma falha de segurança |

## Como rodar

**Pré-requisitos:** JDK 25, Maven 3.9+, Docker (banco local e testes) e Node 22+.

```bash
docker compose up -d                 # PostgreSQL local

cd backend
mvn spring-boot:run                  # API em http://localhost:8080

cd frontend
npm install
npm start                            # app em http://localhost:4200
```

Crie uma conta em http://localhost:4200/cadastro. Com a API rodando:

- **Swagger:** http://localhost:8080/swagger-ui.html (só em desenvolvimento).
- **Saúde da API:** http://localhost:8080/actuator/health.

### Testes

```bash
cd backend && mvn verify                     # unitários e integração (precisa do Docker)
cd frontend && npm test -- --watch=false     # Vitest
```

### Estrutura

```
backend/    API REST (Java 25, Spring Boot, PostgreSQL, Flyway)
frontend/   App Ionic + Angular: web (PWA) e Android (Capacitor)
infra/      Script que cria a produção no Azure e o manual de operação
.github/    CI/CD e Dependabot
```

## Configuração de produção

O perfil `prod` lê tudo de variáveis de ambiente (o [`infra/azure-setup.sh`](infra/azure-setup.sh) configura todas):

- **Banco:** `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`.
- **Migrações:** `FLYWAY_USERNAME` e `FLYWAY_PASSWORD`, um usuário separado, só para elas.
- **Chaves:** `JWT_SECRET` e `MFA_ENCRYPTION_KEY`, 32 bytes em Base64 cada: `openssl rand -base64 32`.
- **CORS:** `CORS_ALLOWED_ORIGINS`.

A API se recusa a subir com configuração fraca: chave curta, `*` no CORS ou as chaves de desenvolvimento do repositório. A imagem Docker já sobe com `SPRING_PROFILES_ACTIVE=prod`.

## Autor

Feito por **Manoelito Holanda** ([@ManoelitoHCM](https://github.com/ManoelitoHCM)).

O código está aberto para consulta. Todos os direitos reservados: não há licença de uso.
