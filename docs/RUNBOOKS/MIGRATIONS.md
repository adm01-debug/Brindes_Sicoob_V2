# Runbook — Migration no banco canônico

> Use quando: precisa criar/alterar tabela, política, função ou cron no projeto Supabase.

## Regra que não se negocia

**Em produção só entra migration.** O projeto `cfmzkthhgliqelozlmwu` é alterado pelo caminho
oficial — nada de `ALTER` no painel, nada de `supabase db push`, nada de script avulso com
`service_role`. O motivo é concreto: o histórico tem backlog fora do ledger, e um `ALTER`
manual faz a `main` descrever um banco que não existe → o CI acusa drift e a divergência
cresce até ninguém mais saber o que está aplicado.

## 1. Criar a migration

```
supabase/migrations/<AAAAMMDDHHMMSS>_<ficha>_<slug>.sql
```

O prefixo é a chave de ordenação: data e hora reais, sem repetir.

Se a tabela é nova em `public`, a mesma migration precisa trazer **as três coisas**:
`GRANT`, `ENABLE ROW LEVEL SECURITY` e `CREATE POLICY`. Uma sem as outras é tabela aberta.

Função `SECURITY DEFINER` precisa de `SET search_path` e de checagem de autorização dentro
do corpo. Sem isso é escalada de privilégio — e é o padrão que o `PLC-35` segue para servir
de exemplo.

## 2. Registrar na allowlist

O aplicador **não descobre** arquivos: ele aplica somente o que está em `TARGETS`, em
`scripts/db/apply-sicoob-migrations.mjs` (hoje 267 entradas). Cada entrada carrega o
`sha256` do arquivo. Editar a migration depois de liberada quebra o hash e o job falha — é
proteção, não obstáculo: significa que o que foi revisado é o que vai a produção.

## 3. Testar antes de aplicar

O padrão dos testes de migration (`tests/migrations/*.test.ts`) lê o SQL como texto e
trava as garantias: GRANT correto, `search_path`, piso, dedupe, agendamento idempotente.
Não vale teste que só verifica se a string existe sem dizer por quê.

Prove que o teste morde: **mute a migration de propósito** (baixe um limite, remova um
`REVOKE`, abra um `GRANT`) e confirme que o teste falha. Depois restaure e confirme com
`diff`. Sem isso, o teste passa em tudo e não protege nada — o `PLC-35` só ganhou teste
meses depois e nesse intervalo as duas funções podiam regredir em silêncio.

## 4. Aplicar

1. PR com a migration + entrada na allowlist + teste.
2. CI verde. **Migration é regra 8: PR fica aberta para o dono aprovar, o agente não mergeia.**
3. Aprovado → o workflow `apply-sicoob-migrations.yml` aplica pelo caminho oficial.

## 5. Conferir que aplicou

- `node scripts/db/check-migration-ledger-drift.mjs` → sem drift
- `node scripts/db/dump-schema-baseline.mjs` se o baseline precisar acompanhar
- `node scripts/db/compare-types-api.mjs` quando mexeu em tabela exposta à API

## Limites conhecidos

- Edge function tem teto de plano (`function.max_count`, 402): migration que dependa de
  nova função publicada pode ficar pronta e não conseguir ir ao ar.
- A allowlist não aplica em lote fora de ordem: ordene por timestamp.
- Nunca reescreva uma migration já aplicada. Correção é migration nova.
