# EDG-30 — Pipeline de publicação cobre 7 de 100 funções

- Origem: Sicoob (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: correções podem ficar no GitHub sem chegar ao ar, sem alarme.

## Estado real conferido

IMPLEMENTADO — a publicação já é derivada do manifesto; o que faltava era a trava contra divergência.

### Como a lista é derivada hoje

`scripts/ci/verify-supabase-functions-published.mjs:4` exporta `requiredFunctions` — a fonte única. Dela saem:
- o laço de publicação do `.github/workflows/deploy-sicoob-functions.yml` (mesmos 100 nomes);
- a verificação pós-deploy (`verifyPublishedFunctions` cobra `ACTIVE`, versão válida e ausência de regressão
  de versão, comparando `functions list` antes e depois);
- o ratchet `scripts/ci/check-edge-allowlist-coverage.mjs` (dívida nova reprova, baseline em
  `.edge-allowlist-baseline.json`);
- o mapa que o `scripts/check-edge-authorization.mjs:235` usa como "publicadas".

A marcação `runtime: "source-only"` do `_shared/edge-authz-manifest.ts` é o que tira do ar as funções inertes
(9 hoje: stubs 410 e testes locais). Elas não entram na allowlist por decisão registrada, não por esquecimento.

### Medido agora

`node scripts/ci/check-edge-allowlist-coverage.mjs --listar`:
`116 funções, 74 invocadas pelo produto, 100 publicáveis, 0 invocadas pelo front sem caminho de publicação
(+1 só do E2E: e2e-cleanup)`.

O CSV da auditoria dizia "allowlist cobre 13 de 109". Hoje são **100 de 116** — o número mudou porque as
rodadas anteriores incorporaram as funções. As 17 restantes são `source-only` (stubs 410, despublicadas) ou
E2E, que não devem ser publicadas.

### O que faltava (e foi feito agora)

Nada impedia a próxima divergência: o laço do workflow repetia a lista digitada. Acrescentar uma função só em
`requiredFunctions` fazia a publicação parar em silêncio, e o verificador pós-deploy acusaria depois — no
meio de um deploy de produção.

`tests/scripts/edge-deploy-lista-do-manifesto.test.ts` (3/3) trava a paridade: os nomes do laço têm de ser
exatamente `requiredFunctions` (nem sobra, nem falta), sem repetição, e o workflow tem de continuar chamando o
verificador pós-deploy. Prova negativa: removendo `webhook-inbound` do laço, reprova com
`faltando: ["webhook-inbound"]`. `actionlint` limpo.

Evidência em `docs/execucao/evidencias/publicacao-funcoes-paridade.json`.


## O que falta (auditoria)

publicação versionada (lista derivada do manifesto `runtime: deployed`) com verificação de versão.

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

- RESOLVIDO — ver `Estado real conferido` acima.
