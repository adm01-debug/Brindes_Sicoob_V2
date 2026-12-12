# Candidato de release — 2026-12-13

PLA-T097. Este documento é o artefato que faltava para decidir lançamento: reúne o SHA publicado,
o manifesto de ambientes conferido e o estado objetivo de banco e Edge Functions, com veredito.

## Identificação

| Item | Valor |
| --- | --- |
| Commit da `main` no momento da conferência | `0143fa09cffebf4a47eb2fd8112232da2d55eef3` (`chore(recon15): screenshot do PWA...` #903) |
| Artefato servido no domínio | `https://brindes-sicoob-v2.vercel.app/version.json` → `sha 0143fa09cffebf4a47eb2fd8112232da2d55eef3`, `ref main`, `origem vercel`, construído em 2026-12-12T03:51:50.230Z |
| Domínio | `HEAD /` → **200** |
| Manifesto | `docs/execucao/manifesto-ambientes.json` regenerado contra a `main` e conferido (`--conferir`) |
| Edge Functions na allowlist publicável | **102** |
| Migrations no repositório | **731** arquivos em `supabase/migrations/` |
| Migrations autorizadas a aplicar (`TARGETS`) | **137** |

O SHA do artefato no ar é **igual** ao SHA da `main`: o que o cooperado usa é exatamente o que está
versionado. Nenhuma evidência colhida antes contra outro SHA vale para este candidato (regra gravada no
próprio manifesto).

## Estado do banco de produção

Medido no ledger real (`supabase_migrations.schema_migrations`) em 2026-12-13:

| Medida | Valor |
| --- | --- |
| Versões no ledger | **248** |
| Última versão aplicada | `20261209250000` |
| Autorizadas e **já aplicadas** | **136 de 137** |
| Autorizadas e **pendentes** | **1** — `20261209260000` |
| Versões no ledger fora da allowlist (histórico anterior ao controle) | 112 |

Além dessa pendência, 5 objetos que a `main` já referencia não existem em produção
(`sicoob_order_incidents`, `sicoob_order_incident_events`, `sicoob_campaigns`,
`sicoob_order_item_destinations`, `sicoob_order_comments`) — ver
`docs/execucao/migrations-nao-aplicadas-2026-12-13.md`. A PR #907 autoriza as 6 versões que os criam e
está aguardando liberação (altera allowlist de migrations em produção).

## Veredito

**Candidato NÃO aprovado para lançamento.** Motivo único: divergência entre repositório e banco —
136/137 autorizadas aplicadas e 5 objetos ausentes em produção. Código, artefato e domínio estão
alinhados; o que falta é a aplicação das migrations (#907) com conferência no ledger.

Sequência para virar release:

1. Merge da #907.
2. `apply-sicoob-migrations.yml -f confirmar=APLICAR` na `main`; conferir ledger **254** e as 6 versões presentes.
3. Regenerar `scripts/db/migration-ledger-baseline.json` e este documento contra o novo SHA.
4. Se o ledger fechar e o `/version.json` do domínio servir o novo SHA, o candidato passa a aprovado.

## Como reconferir

```bash
node scripts/release/gerar-manifesto-ambientes.mjs --conferir    # manifesto x checkout
curl -s https://brindes-sicoob-v2.vercel.app/version.json        # SHA servido
psql "$SUPABASE_DB_URL" -t -A -c "select count(*) from supabase_migrations.schema_migrations"
```

A última linha exige conexão de leitura ao projeto canônico; não imprimir a URL com credencial.