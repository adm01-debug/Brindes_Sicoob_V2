# SIC-005 — Tema e identidade por Central/Singular cadastrados mas nunca aplicados

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: uma segunda cooperativa não vê a própria marca; o cadastro de tema não tem efeito.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

UI e hook — aplicar o tema e o logo da cooperativa do usuário logado.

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

- **PRONTO (23/12/2026).** A parte que faltava (Central) foi implementada nesta sessao; nome, codigo e
  tema ja estavam feitos.

O que existia antes, conferido no codigo:

| Peca | Evidencia |
|---|---|
| Hook | `src/hooks/sicoob/useCooperativeIdentity.ts` — le `cooperativas` por `profiles.cooperativa_id` e resolve o rotulo de `sicoob_temas` |
| Badge | `src/components/layout/CooperativeIdentityBadge.tsx` |
| Onde aparece | `src/components/layout/Header.tsx:137` — no header de todas as telas |
| Teste | `tests/hooks/useCooperativeIdentity.test.tsx` |

**O que faltava e foi feito:** a marca da Central (`sicoob_centrais.primary_color` e `logo_url`) estava
cadastrada desde `20260517131757_ae4434bf...sql:2-4` e **nenhuma linha do front a lia** — so o
`types.ts` gerado. Agora:

- `useCooperativeIdentity` seleciona `central_id` da Singular e busca `sicoob_centrais`
  (`name`, `primary_color`, `logo_url`). Se a Singular nao tem Central, **nem consulta**.
- O badge aplica a cor da Central na borda e no fundo (`${cor}33` e `${cor}0d`) e troca o icone pelo
  **logo da Central** quando existe; sem logo, mantem o icone pintado com a cor da Central.
- O tooltip passou a mostrar `Central: <nome>`.
- Sem cor cadastrada, cai no token `brand` — nada muda para quem nunca configurou.

Verificacao executada:
- `npx tsc --noEmit -p tsconfig.json` -> **0 erros**.
- `npx vitest run tests/hooks/useCooperativeIdentity.test.tsx` -> **5 testes, 5 passaram**, incluindo dois
  novos: "traz a marca da Central (nome, cor e logo)" e "nao busca Central quando a Singular nao esta
  vinculada a nenhuma".

Decisao de engenharia registrada: `sicoob_temas` **nao** e identidade visual — e segmentacao de catalogo
("Agro & Campo", "Praia & Verao"). Por isso o tema continua indo como rotulo de contexto, e a marca usa a
Central, que e quem de fato tem cor e logo cadastrados.
