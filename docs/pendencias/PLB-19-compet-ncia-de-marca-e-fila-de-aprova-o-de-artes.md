# PLB-19 — Competência de marca e fila de aprovação de artes

- Origem: Arte e prova técnica (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: quem aprova o gasto também aprova a marca, sem o crivo do marketing.

## Estado real conferido

IMPLEMENTADO em 11/12/2026 (migration `20261211120000_plb19_competencia_marca.sql`) e conferido
em 23/12/2026 no log do run `51278117262` do `apply-sicoob-migrations.yml` (`"pending": []`, versao presente
no bloco `applied`).

O problema era nao existir competencia de marca: qualquer pessoa decidia arte de qualquer marca. Agora a
competencia e um dado, nao um cargo:

| Camada | Onde |
|---|---|
| Banco | `sicoob_brand_competences` (marca x ator x concessao) |
| Regra | `sicoob_actor_has_brand_competence`, `assert_sicoob_brand_actor` (guarda), `grant_`/`revoke_sicoob_brand_competence` |
| Fila | `list_sicoob_pending_artworks_for_brand_actor()` — so devolve arte de marca para quem tem competencia |
| Decisao | `decide_sicoob_order_artwork()` — exige a competencia antes de aprovar ou reprovar |
| Tela | `src/pages/sicoob/admin/BrandCompetencesPage.tsx` |
| Servico | `src/services/sicoob/brandCompetenceService.ts` |
| Rotulos | `src/lib/sicoob/brandCompetenceLabels.ts` |

A marca do orcamento e a competencia sao validadas no banco; esconder o botao na tela nao substitui a
guarda, entao a chamada direta a API tambem e recusada.

## O que falta (auditoria)

nada pendente nesta ficha. O que resta e operacional: conceder as competencias reais aos
designers em producao enquanto a tela ainda estiver vazia.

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

- RESOLVIDO em 23/12/2026 (migration aplicada + tela, servico e guarda de banco no lugar)
