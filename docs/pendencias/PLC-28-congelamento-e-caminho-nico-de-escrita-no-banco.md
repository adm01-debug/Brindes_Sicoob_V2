# PLC-28 — Congelamento e caminho único de escrita no banco

- Origem: C. Banco de dados e paridade GitHub × Supabase
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: ferramentas externas podem alterar o banco de produção fora do controle de versão.

## Estado real conferido

**Nenhum workflow aplica schema automaticamente** — `git grep` por `db push`/`supabase db` em `.github/workflows/` não encontra nada. Os dois que tocam banco são `workflow_dispatch` com confirmação digitada e `environment construction`
(`apply-sicoob-migrations.yml`, `deploy-sicoob-functions.yml`).

Ou seja: o desenho já estava certo, mas **nada impedia** alguém de rodar
`supabase db push` com o `SUPABASE_ACCESS_TOKEN`, ou de commitar um `.sql` de
hotfix. A regra existia na cabeça das pessoas, não no repositório.

## O que foi feito

`scripts/check-single-write-path.mjs` — gate que procura os três atalhos:

| Atalho | Por que é atalho |
| --- | --- |
| `supabase db push`, `supabase migration up`, `psql -c <DDL>` | muda produção sem PR, sem revisão e sem migration versionada |
| `.sql` com DDL fora de `supabase/migrations` | é uma migration disfarçada que o ledger nunca vai conhecer |
| `process.env.DATABASE_URL` / `SUPABASE_DB_PASSWORD` em `src/` | a aplicação não deve ter credencial de conexão direta |

**Exceções explícitas, não implícitas.** O gate libera:

- o workflow autorizado (`apply-sicoob-migrations.yml`), listado com o motivo;
- `supabase/schema-baseline.sql` — é referência, não escrita;
- SQL marcado como descartável no cabeçalho (`Postgres descartável`, `PostgreSQL 17 isolado`);
- fixture que recria os papéis do Supabase (`CREATE ROLE anon NOLOGIN` — o projeto oficial já tem esses papéis, então o comando falharia);
- seed que desliga triggers (`SET session_replication_role = replica` — em banco real isso seria incidente, nunca caminho normal).

Rodou na CI (`ci.yml`, step `Escrita no banco tem caminho unico (PLC-28)`).

## O que NÃO foi feito, e por quê

- **Revogar/rotacionar `SUPABASE_ACCESS_TOKEN`** — é segredo de infraestrutura.
  Rotacionar exige atualizar o secret no GitHub e reautenticar o CLI; fazer isso
  sem o dono presente quebra o pipeline. Fica como decisão dele, com o roteiro
  em `docs/RUNBOOKS/CREDENTIAL_ROTATION.md`.
- **Restringir quem pode rodar o workflow de aplicação** — é configuração de
  Environment no GitHub (regra de aprovação), não código. Registrado como
  próximo passo.

## Camadas afetadas

- CI (`.github/workflows/ci.yml`), scripts de verificação

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Schema muda por migration versionada, aplicada por workflow com confirmação. Nunca por comando manual.

## Raio de impacto

- Só leitura do repositório; nenhum acesso a banco

## Dependencias

- Nenhuma

## Criterio de aceite

- Gate verde no estado atual
- Gate vermelho ao plantar `supabase db push` num script ou um DDL fora de migrations
- `actionlint` limpo no workflow alterado

## Verificação executada

- `node scripts/check-single-write-path.mjs` → ✅ verde (após classificar as 6 exceções legítimas)
- Com `scripts/deploy-errado.mjs` (`supabase db push`) e `scripts/qa/hotfix.sql` (`ALTER TABLE`) plantados → ❌ 2 achados com os arquivos certos; removidos → ✅ verde
- `actionlint .github/workflows/ci.yml` → limpo
- **NÃO VERIFICADO**: rotação do `SUPABASE_ACCESS_TOKEN` e regras de aprovação do Environment (exigem o dono).

## Estado final

- PRONTO — gate, exceções justificadas e CI. Rotação de token e regra de Environment ficam para o dono.
