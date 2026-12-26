# SIC-061 — Política de aprovação por cooperativa sem regras de alçada e sem tela

- Origem: 7. Aprovação (interna e link público) (Fluxos Sicoob)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P1 | Esforco: G
- Impacto no negocio: cada cooperativa não consegue configurar suas regras; todas operam com a mesma regra técnica.

## Estado real conferido

PARCIAL - alcada existe por cooperativa no banco: pa_budgets.limite_alcada (migration 20260502143127) e pa_category_thresholds.limite_alcada por categoria (20260504211811); confirm_sicoob_order valida server-side (20260911143000). Sem tela de regras por cooperativa e sem n minimo de propostas/janelas/responsaveis.

## O que falta (auditoria)

atributos de alçada por valor e categoria, nº mínimo de propostas, janelas e responsáveis, e tela de cadastro e versão. Os valores reais dependem das cooperativas.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `BLOQUEADA_EXTERNA`, veredito `INDICIO`.

## Levantamento técnico (2026-12-24) — o que falta é regra, não código

| Peça | Existe? | Onde |
| --- | --- | --- |
| Alçada por **valor** do PA | Sim, aplicada no servidor | `pa_budgets.limite_alcada`; `tg_quote_respects_pa_alcada()` em `20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql:8-57` |
| Verba mensal bloqueando no servidor | Sim | `20261219040000_pla_t056_*` |
| Política versionada por cooperativa | Sim | tabela `sicoob_approval_policies` (`schema-baseline.sql:27541`) |
| Tela de publicação da política | Sim | `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx` (688 linhas) |
| Alçada por **categoria de produto** | **Não** | sem coluna em `sicoob_approval_policies` nem em `pa_budgets` |
| Alçada **nominal** (por pessoa) | **Não** | idem |

`sicoob_approval_policies` guarda só `version`, `effective_from/until`, `is_active`, `forbid_self_approval` e `require_active_membership` — nenhum campo de limite ou aprovador.

Construir alçada por categoria ou por pessoa sem saber os limites e aprovadores de cada cooperativa produziria tela vazia e regra sem dado. **Aguarda decisão do dono** (agrupada com SIC-054).
