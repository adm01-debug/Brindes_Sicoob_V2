# Runbook — Incidente de RLS (acesso indevido ou negado em massa)

> Use quando: alguém vê dado de outra cooperativa, uma tela que funcionava começou a
> devolver 403/lista vazia, ou o alerta "Negacoes de RLS em volume" disparou.

## 1. Antes de tudo: descobrir se é regra errada ou ataque

| Sintoma | Significado | Ação |
|---|---|---|
| Alerta `rls_denial_burst:<tabela>` | ≥ 25 negações em 15 min numa mesma tabela | §2 |
| Usuário relata **ver** dado que não é dele | Policy ampla demais (falha de *sigilo*) | §4 — urgente |
| Usuário relata **não ver** o que deveria | Policy restritiva demais (falha de *disponibilidade*) | §3 |

Negação em massa quase sempre é **um hook apontando para tabela fora do escopo** depois de
mudança de navegação — não é invasão. Confirme antes de abrir incidente de segurança.

## 2. Ler o que o monitor já coletou

> O outro alerta do PLC-35, `cron_job_failing:<job>` (rotina agendada falhando),
> tem runbook proprio em `CRON_FALHANDO.md`. Rotina parada e receita parada.

O `PLC-35` roda `public.check_rls_denials()` a cada 15 minutos e grava em
`workspace_notifications` com `metadata->>'incident_key' = 'rls_denial_burst:<tabela>'`
para todo usuário com `user_roles.role = 'admin'`.

O detalhe bruto está em `public.rls_denial_log` (`user_id`, `table_name`, `created_at`).
O painel `AdminSegurancaAcessoPage` consolida isso em `qa_rls_audits`.

Agravamento de tabela não catalogada cai na **partição default** — se o alerta vier dela,
o primeiro passo é descobrir qual tabela nova nasceu sem RLS.

## 3. Negação indevida (usuário deveria ver e não vê)

1. Pegue o `user_id` e a tabela em `rls_denial_log`.
2. Rode a matriz de papéis: `node scripts/db/audit-core-rls.mjs` (o mesmo comando do CI em
   `.github/workflows/migration-ledger-drift.yml:49`).
3. Compare a policy com `public.is_supervisor_or_above()` / `can_manage_quote_scope()` —
   o RBAC canônico fica em `src/lib/rbac/route-matrix.ts` e no banco.
4. **Corrija por migration nova.** Nunca `ALTER POLICY` no painel: a `main` tem branch
   protection e o ledger acusa drift (`scripts/db/check-migration-ledger-drift.mjs`).

## 4. Exposição indevida (usuário vê o que não deveria) — URGENTE

Esta é a única situação que justifica aplicar um fix fora do fluxo normal, porque cada
minuto é vazamento entre cooperativas.

1. `REVOKE`/`DROP POLICY` direto pelo SQL do projeto para **fechar o buraco agora**
   (perder acesso é reversível; vazar dado não é).
2. Registre o horário exato. A `rls_denial_log` e o `admin_audit_log` são a evidência.
3. Abra a migration de correção **no mesmo dia** para que a `main` volte a descrever o banco.
4. Rode `node scripts/db/check-migration-ledger-drift.mjs` até ficar limpo, senão o CI fica
   vermelho e a divergência se perpetua.

## 5. Fechar o incidente

- [ ] `node scripts/db/audit-core-rls.mjs` sem achados
- [ ] `SELECT public.check_security_health()` != `'SECURE'` falso fixo — o `DB-28` corrigiu
      o valor hardcoded; conferir o status real
- [ ] Migration aplicada pela allowlist (`scripts/db/apply-sicoob-migrations.mjs`)
- [ ] `rls_denial_log` volta ao volume normal por 1 hora
- [ ] Ficha em `docs/pendencias/` registrando causa, correção e teste que impede reincidência

## Limites conhecidos

- O monitor alerta; ele **não** desliga nada nem revoga acesso sozinho.
- Piso de amostra é 25 negações/15 min. Abaixo disso, só o painel mostra.
- Os testes da migration estão em `tests/migrations/plc35-alertas-operacionais.test.ts`.
