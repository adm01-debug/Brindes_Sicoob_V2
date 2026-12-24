# PLC-62 — Campanhas: marcos regressivos e modelos salvos por cooperativa

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: campanhas com data fixa (ex.: Dia do Cooperativismo) não têm alerta de prazo.

## Estado real conferido

IMPLEMENTADO na parte de marcos regressivos, em conjunto com PLB-15.

- `calcularCronogramaDaCampanha` + `CronogramaDaCampanhaPainel` (detalhe em PLB-15).
- `calcularViabilidadeCampanha` (já existia) continua avisando se a janela até a data limite comporta
  o prazo de preparo; o painel novo decompõe essa janela etapa por etapa e sinaliza atraso.

Pendente nesta ficha: **modelos institucionais salvos por cooperativa**. Fora do escopo desta entrega
por depender de tabela nova (migration) e de decisão do dono sobre quais modelos são institucionais;
registrado como pendência.

## O que falta (auditoria)

marcos regressivos com impacto de atraso e modelos institucionais por cooperativa.

Coberto: marcos regressivos com impacto de atraso.
Não coberto: modelos institucionais por cooperativa.

## Camadas afetadas

- `src/lib/sicoob/campaignTimeline.ts`
- `src/pages/sicoob/admin/CampaignsPage.tsx`
- `tests/lib/campaign-milestones.test.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Somente leitura. Nenhuma migration.

## Dependencias

- PLB-15 (mesma entrega).

## Criterio de aceite

- [x] Campanha com data fixa mostra antes quanto tempo cada etapa tem.
- [x] Atraso de etapa é sinalizado antes do evento.
- [ ] Modelos institucionais por cooperativa (pendente, precisa de tabela e decisão do dono).

## NÃO VERIFICADO

- Nenhuma sessão autenticada aberta; validado por typecheck, lint e 8 testes de unidade.

## Estado final

- PRONTO nos marcos regressivos; modelos por cooperativa seguem pendentes.
