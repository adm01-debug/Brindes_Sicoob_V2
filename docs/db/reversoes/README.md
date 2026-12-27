# Reversões de migration (SQL de "Down")

**Nada aqui é aplicado automaticamente.** Estes arquivos existem porque o repositório não tinha
nenhum lugar versionado para o SQL de reversão: a convenção vigente manda apenas documentar os
comandos de "Down" no corpo do Pull Request (`CONTRIBUTING.md:89`, repetido em
`docs/agentes/banco.md:123-125`), e `scripts/db/apply-sicoob-migrations.mjs` não tem modo
`--revert`. O texto do PR se perde; o arquivo não.

Regras:

- **Fora da allowlist.** Nenhum arquivo desta pasta entra em `TARGETS` de
  `scripts/db/apply-sicoob-migrations.mjs`, nem em `supabase/migrations/`. Se entrasse em
  `supabase/migrations/`, o Supabase o trataria como migration nova e o aplicaria em sequência —
  o oposto do que ele serve para fazer.
- **Execução é decisão do dono**, manual, no SQL Editor do Supabase do projeto oficial
  (`cfmzkthhgliqelozlmwu`), colando o bloco necessário. Agente não executa.
- **Um arquivo por migration**, mesmo timestamp, sufixo `_down.sql`.
- Reversão parcial é permitida e está marcada no cabeçalho de cada arquivo: só o bloco que
  interessa precisa ser colado.
