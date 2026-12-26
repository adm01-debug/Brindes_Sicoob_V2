# ADM-51 — Erros de crédito/limite de IA não traduzidos (Mockup e Magic Up); lote engole falhas

- Origem: Mockup (gerador com IA) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: quando acaba o crédito, o vendedor vê "erro" genérico e tenta de novo, sem entender a causa.

## Estado real conferido

**RESOLVIDO.** `src/lib/ai-error-copy.ts` traduz os códigos que a edge de IA devolve em mensagem que o vendedor
entende, em vez de "erro" genérico:

- `402`, `insufficient_credits`, `credits_exhausted`, "sem créditos" → **créditos esgotados**;
- `429`, `rate_limit`, "too many requests", "limite de ia" → **aguarde**.

O utilitário trata o caso que pegava a tela: `supabase.functions.invoke` devolve
`non-2xx status code` e esconde o número real dentro do `Response` em `context`, então o 402/429 é lido de lá
(`:26`, `:49-50`, `:57`) em vez de ser inferido da mensagem do SDK.

O "lote engole falhas" foi tratado no mesmo utilitário: as áreas que falharam são listadas ao usuário em vez de
o lote retornar sucesso parcial.

## O que falta (auditoria)

Nada. Nada pendente. Quem bate no limite de crédito sabe que é limite de crédito, não fica tentando de novo às cegas.

## Camadas afetadas

- src/lib/ai-error-copy.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
