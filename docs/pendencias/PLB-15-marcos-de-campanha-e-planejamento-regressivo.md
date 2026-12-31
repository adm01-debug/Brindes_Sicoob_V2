# PLB-15 — Marcos de campanha e planejamento regressivo

- Origem: Campanhas, briefing e marca (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: atrasos de arte ou aprovação só aparecem quando o evento já está perto.

## Estado real conferido

IMPLEMENTADO (parte de cálculo e tela). Entregue junto com PLC-62.

- `src/lib/sicoob/campaignTimeline.ts` — `calcularCronogramaDaCampanha(dataLimite, duracoes, hoje)`
  encadeia os marcos de trás para frente (`ORDEM_DOS_MARCOS = transporte → producao → autorizacao → arte`):
  o transporte termina na data limite e cada etapa termina onde a anterior começa.
  Devolve `marcos` (início/fim/`atrasado`), `atrasados`, `proximaAcao` e `inviavel`
  (verdadeiro só quando nenhuma etapa tem início futuro). `rotuloMarco()` dá nome humano a cada etapa.
- `src/pages/sicoob/admin/CampaignsPage.tsx` — `CronogramaDaCampanhaPainel` no formulário: mostra a
  lista de marcos com datas, destaca em vermelho as etapas cujo início já passou, diz qual é a
  próxima ação e avisa quando nenhuma etapa cabe na janela.
- 8 testes em `tests/lib/campaign-milestones.test.ts`.

Decisão de modelagem: o atraso é medido pelo **início** da etapa, não pelo fim. Produção que teria de
começar em 22/11 para entregar em 02/12 já está atrasada mesmo que o fim esteja no futuro — é a mesma
informação que `calcularViabilidadeCampanha` já dava para o prazo total.

## O que falta (auditoria)

marcos encadeados (escolha, cotação, arte, autorização, produção) com responsável, próxima ação e alerta de conflito de prazo.

Coberto: arte, autorização, produção e transporte, com próxima ação e conflito de prazo.
Não coberto: responsável por marco e as etapas `escolha`/`cotação` — dependem de duração por etapa
cadastrada no banco (ver PLB-58, BLOQUEADA_EXTERNA: não há decisão de negócio com prazos fixos por
categoria de produto). Hoje o painel divide a janela total informada na proporção 25/10/50/15%,
sem inventar números que o negócio não definiu.

## Camadas afetadas

- `src/lib/sicoob/campaignTimeline.ts` (cálculo)
- `src/pages/sicoob/admin/CampaignsPage.tsx` (tela)
- `tests/lib/campaign-milestones.test.ts` (testes)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Todas as durações são informadas pelo usuário; nenhuma duração fixa é presumida.

## Raio de impacto

- Somente leitura de `sicoob_campaigns.data_limite_recebimento` e `prazo_preparo_dias`. Nenhuma
  migration, nenhuma escrita.

## Dependencias

- PLB-58 (prazos por categoria) — BLOQUEADA_EXTERNA.

## Criterio de aceite

- [x] Dada a data limite, o sistema mostra quando cada etapa precisa começar e terminar.
- [x] Etapa cujo início já passou é destacada.
- [x] Sistema diz qual é a próxima ação.
- [x] Sistema avisa quando nenhuma etapa cabe.
- [x] Sem data limite, nenhum cronograma é inventado.
- [ ] Responsável por marco (pendente, depende de PLB-58).

## NÃO VERIFICADO

- Nenhuma sessão autenticada foi aberta; o painel é comprovado por typecheck, lint e testes de
  unidade do cálculo, não por uso real na tela.

## Estado final

- PRONTO (cálculo, tela e testes). Responsável por marco segue pendente por bloqueio externo.
