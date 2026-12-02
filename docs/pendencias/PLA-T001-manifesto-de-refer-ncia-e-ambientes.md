# PLA-T001 — Manifesto de referência e ambientes

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: P
- Impacto no negocio: ninguém consegue afirmar com certeza qual versão do portal o cliente está usando.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

manifesto com SHA da `main`, artefato servido, domínio, publicador, banco canônico, catálogo somente leitura e data. Também a regra que invalide evidência por mudança de SHA.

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

- ENTREGUE (02/12/2026). `docs/execucao/manifesto-ambientes.json`, gerado por
  `scripts/release/gerar-manifesto-ambientes.mjs` (`npm run release:manifesto`).
  Reune SHA e ref do artefato servido, publicador canonico (Vercel, decisao de
  08/11/2026), dominio, banco canonico, projetos somente leitura e proibidos
  como alvo de E2E, allowlist de edges contra o total no repo, migrations no
  repo contra as autorizadas a aplicar, o estado medido do inventario e a data.
  Todo valor vem de fonte versionada, nunca digitado no script.
- Regra de invalidacao: `npm run release:manifesto:conferir` sai com 1 quando o
  SHA do checkout nao e o do manifesto, e tambem quando o manifesto foi gravado
  sem SHA. Coberta por `tests/scripts/manifesto-ambientes.test.ts` (12 testes).
- Continua aberto fora deste item: PLA-T095 (header servido em `/` nao provado,
  host bloqueado pelo proxy) e, por consequencia, PLA-T097.
