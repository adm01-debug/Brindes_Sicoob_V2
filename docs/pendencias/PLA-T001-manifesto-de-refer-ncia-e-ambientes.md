# PLA-T001 — Manifesto de referência e ambientes

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: ninguém consegue afirmar com certeza qual versão do portal o cliente está usando.

## Estado real conferido

ENTREGUE em 02/12/2026 e reconferido em 24/12/2026

O manifesto existe em `docs/execucao/manifesto-ambientes.json` e cobre exatamente os campos que a
ficha pedia:

| Campo do manifesto | O que responde |
| --- | --- |
| `artefato_servido` | SHA e ref do artefato que esta no ar |
| `publicador` | Vercel, projeto `brindes-sicoob-v2`, time `juca1` e dominio |
| `banco` | banco canonico, projetos somente leitura e projetos proibidos como alvo de E2E |
| `edges` | allowlist de edges publicadas contra o total no repo |
| `migrations` | migrations no repo contra as autorizadas a aplicar |
| `estado_medido` | estado do inventario no momento da medicao |
| `medido_em` | data da medicao |
| `regra_de_invalidacao` | a propria regra, declarada no artefato |

Geracao e conferencia:

- `npm run release:manifesto` — `scripts/release/gerar-manifesto-ambientes.mjs`
- `npm run release:manifesto:conferir` — sai com **1** quando o SHA do checkout nao e o do manifesto
  e tambem quando o manifesto foi gravado sem SHA
- `tests/scripts/manifesto-ambientes.test.ts` — 12 testes cobrindo a regra

Todo valor vem de fonte versionada; o script nao tem numero digitado a mao.

## O que falta (auditoria)

Nada nesta ficha. Segue aberto em itens vizinhos: PLA-T095 (header servido em `/` nao provado, host
bloqueado pelo proxy) e, por consequencia, PLA-T097.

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
