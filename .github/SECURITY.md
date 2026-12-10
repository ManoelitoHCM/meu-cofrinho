# Segurança

## Como relatar uma falha

Encontrou uma falha de segurança no Cabe no Cartão? Mande um e-mail para **mhcm.dev@gmail.com**
com o que você encontrou e como reproduzir. Por favor, não abra uma issue pública antes de a falha
ser corrigida.

- Resposta inicial em até 7 dias.
- Não acesse, altere nem apague dados de outras pessoas para provar a falha: uma conta sua basta.
- Testes que derrubam o serviço (negação de serviço, força bruta em massa) estão fora do escopo.

## O que já existe

- HTTPS em tudo; senhas com bcrypt; verificação em duas etapas opcional (app autenticador).
- Sessão curta (15 min) renovada por refresh token girado a cada uso, com detecção de reuso e
  validade máxima de 30 dias.
- Limite de tentativas por e-mail e por IP; dados isolados por usuário em todas as consultas.
- Banco acessado por um usuário sem permissão para mudar tabelas; segredos fora do Git.
- Dependências verificadas no CI (`npm audit`) e atualizadas pelo Dependabot.

Os detalhes de operação (backup, restauração e resposta a incidentes) estão em `infra/README.md`.
