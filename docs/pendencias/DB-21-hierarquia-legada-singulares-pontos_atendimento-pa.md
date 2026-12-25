# DB-21 — Hierarquia legada (`singulares`, `pontos_atendimento`, `pa_singularidades`)

**Status:** PRONTO
**Prioridade:** P3
**Camada:** banco
**Resolvida por:** SIC-006 (`20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`)

## Auditoria original

"nomes duplicados da hierarquia (PA, singular) levam a cadastros e relatórios na
tabela errada". Ação: "aprovar a remoção e corrigir o ER".

## Estado real conferido

O risco descrito **já está fechado**, e a remoção física não é necessária nem
segura fazer sozinho.

### A hierarquia viva

| Papel | Tabela viva | Consumidores em `src/` |
| --- | --- | --- |
| PA / ponto de atendimento | `postos_atendimento` | 20 chamadas |
| Cooperativa / singular | `cooperativas` | 23 chamadas |
| Verba da PA | `pa_budgets` | 10 chamadas |

### As legadas

`singulares` (criada em `20260503172408_*:16`), `pontos_atendimento` e
`pa_singularidades` (criadas em `20260503175512_*:24,44`).

- **Nenhum leitor ou escritor no código**: varredura de `.from('singulares')`,
  `pontos_atendimento`, `pa_singularidades` em `src/` e `supabase/functions/`
  não retorna nada.
- **Vazias em produção** (registrado em `20261216210000_*:5-8`).

### O que SIC-006 fez

Antes dela, `authenticated` ainda podia fazer INSERT/UPDATE/DELETE — era
exatamente o buraco que permitia cadastrar a PA na tabela errada. A migration:

- `REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` nas três
  (`:235-237`);
- `DROP POLICY "Admins can manage singulares"` e três policies `RESTRICTIVE`
  com `false` para INSERT/UPDATE/DELETE (`:239-247`), então nem por RLS se
  escreve;
- comentário na tabela dizendo qual é a viva (`:249-250`).

Resultado: escrita só por `service_role` (BYPASSRLS), leitura preservada para não
quebrar relatório antigo. O modelo vivo é o único caminho de cadastro.

## Por que o DROP não foi feito

A própria SIC-006 registra: "O DROP continua pendente de decisão do dono"
(`:9-10`). Derrubar tabela é destrutivo e irreversível; a trava de escrita já
eliminou o risco de negócio da ficha. O DROP viraria limpeza cosmética com risco
real, então fica registrado para decisão, não executado por conta própria.

## Correção do ER

O ER desatualizado é o mesmo assunto de DOC-50: `ROUTES.md`/diagramas que citam a
hierarquia velha. O banco agora documenta a hierarquia viva por `COMMENT ON
TABLE`/`POLICY`, que é a fonte que o Supabase Studio mostra.

## Verificação

Leitura da migration SIC-006 com arquivo:linha, e varredura de consumo em
`src/`/`supabase/functions` → nenhum.
NÃO VERIFICADO: estado em produção (sem credencial nesta sessão); a conclusão
"vazias" vem do comentário da própria migration.
