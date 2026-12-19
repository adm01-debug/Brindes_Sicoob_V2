# PLB-13 — Campanha institucional com briefing

- Origem: Campanhas, briefing e marca (Plano original, benchmark e backlog)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
- Impacto no negocio: a principal forma de compra do Sicoob (campanha sazonal) não tem lugar no portal.

## Estado real conferido

PARCIAL — a ficha estava desatualizada. Medido em 18/12/2026 (codigo + leitura de
producao, somente leitura):

- **Existe**: `sicoob_campaigns` aplicada em producao (`20261211080000`), coluna
  `quotes.campaign_id` com indice e FK (`20261213030000:19-23`), servico de
  campanha com CRUD e vinculo (`src/services/sicoob/campaignService.ts`), gatilho
  `zzzz_quote_campaign_ativa` ativo em producao (recusa campanha inexistente ou
  encerrada) e heranca de campanha por `source_quote_id`.
- **Regressao achada e corrigida nesta PR**: `save_quote_atomic` tinha parado de
  gravar `campaign_id`. A migration de TRIBUTOS `20261218200000_plb10_...sql`
  redefiniu a funcao inteira e deixou de fora as tres linhas que a
  `20261213030000` tinha acrescentado. Conferido em producao: o
  `pg_get_functiondef` da funcao nao tinha nenhuma mencao a `campaign_id`.
  Efeito: a tela manda `campaign_id` no payload
  (`src/hooks/useQuoteBuilderState.ts:307`,
  `src/hooks/quotes/quoteHelpers.ts:142` e `:175-176`) e o banco descartava em
  silencio — a campanha escolhida no orcamento nunca era gravada. Sem dado a
  corrigir (`quotes` com 0 linhas, `sicoob_campaigns` com 0). Conserto em
  `supabase/migrations/20261219020000_plb13_campanha_volta_ao_salvamento_atomico.sql`,
  com catraca em `tests/migrations/save-quote-atomic-preserva-campanha.test.ts`
  que audita sempre a redefinicao MAIS RECENTE da funcao.
- **Falta** (fora do escopo desta PR): a campanha nao carrega destinos (nem o
  `pa_id` da tabela aparece no formulario) e nao ha cronograma por etapa nem
  modelo de campanha reaproveitavel.

## O que falta (auditoria)

entidade de campanha por cooperativa (objetivo, público, data do evento e de recebimento, destinos, verba e centro de custo, responsável), ligada a itens, kits, propostas e pedidos, com modelos reaproveitáveis.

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

- PARCIAL — base aplicada em producao; regressao do `campaign_id` no
  `save_quote_atomic` corrigida em 18/12 (ver "Estado real conferido"). Segue
  aberto: destinos da campanha e cronograma por etapa.
