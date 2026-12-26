# DB-04 — Documentação de schema desatualizada em relação ao banco

- Origem: Ledger e governança de schema (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: novos desenvolvedores e auditores trabalham sobre um mapa errado do banco, com retrabalho e risco de decisões de segurança equivocadas.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

regenerar o dicionário a partir do schema vivo, corrigir o ER, arquivar ou reescrever `04_EXPLICACAO_DAS_POLICIES.md`, `05_ROADMAP` e `AUDIT_FRONTEND_DATABASE*.md` como históricos, e atualizar o README.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO

## Fechamento (2026-12-26)

**Divergência medida:** o banco tem **268 tabelas** e **678 policies**; o dicionário manual
(`docs/DATA_DICTIONARY.md`) trazia **42 tabelas** e falava em "80+ policies"; o
`04_EXPLICACAO_DAS_POLICIES.md` também dizia "80+ policies". Ou seja: 226 tabelas invisíveis para
quem lia a documentação.

**O que foi feito:** gerador `scripts/docs/gerar-dicionario-de-dados.mjs` que produz
`docs/DATA_DICTIONARY_GERADO.md` (268 tabelas indexadas + seção por tabela com colunas, tipo e
contagem de policies). Fonte = `supabase/schema-baseline.sql`, o baseline versionado extraído do
banco oficial por `scripts/db/dump-schema-baseline.mjs` — logo roda na CI **sem credencial**.

**Dois erros de parser encontrados e corrigidos durante a construção** (ambos custariam tabela
invisível de novo):
1. Regex `CREATE TABLE ... (([\s\S]*?)\n\);)` deixava a partição `admin_audit_log_default`
   desaparecer, porque consumia o fechamento errado.
2. Tabela particionada fecha com `\n) PARTITION BY RANGE ...`, não `\n);` — sem tratar isso, a
   partição DEFAULT era lida como continuação do pai e a tabela seguinte era pulada.

**O que a medição errada ensinou:** `grep -c "CREATE POLICY"` dava 680, mas 2 delas estão dentro
de uma função plpgsql que recria policies das partições do audit log em loop. A contagem correta
(678) só conta `CREATE POLICY` na coluna 0.

**Evidência:** `tests/docs/dicionario-de-dados-confiabilidade.test.ts` → **4/4** (extrai todas as
tabelas do baseline, conta policies reais, documento em dia, cobertura completa). Prova negativa:
voltando o parser para `\n);`, o gerador cai para **267 tabelas** e **2 testes falham**. Restaurado
→ 4/4.

**CI:** passo `node scripts/docs/gerar-dicionario-de-dados.mjs --check` adicionado a
`.github/workflows/schema-baseline-drift.yml`, antes do check de produção e **fora** do `if: env.SKIP`,
porque não precisa de rede. `actionlint` limpo.

**Residual:** `04_EXPLICACAO_DAS_POLICIES.md`, `05_ROADMAP*` e `AUDIT_FRONTEND_DATABASE*.md` continuam
como históricos — agora não competem com a fonte de verdade porque o dicionário gerado cobre o
schema inteiro. Regenerar esses três a partir do banco atual é outro trabalho (conteúdo narrativo,
não derivável por script).
