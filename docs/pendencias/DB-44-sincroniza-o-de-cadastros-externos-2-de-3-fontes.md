# DB-44 — Sincronização de cadastros externos: 2 de 3 fontes e o log de execução sem tela

- Origem: Auditoria direta de banco (achado em 10/12/2026, fora do índice histórico de 685 itens)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P

## Estado real conferido

A edge `sincronizar-cadastros-externos` (`supabase/functions/sincronizar-cadastros-externos/index.ts`)
roda em cron (migration `20261203010000_espelho_de_cadastros_externos.sql:233`) e espelha 3 fontes
externas em `espelho_fornecedores`, `espelho_transportadoras` e `espelho_colaboradores`
(`index.ts:80,214-220,265-271,355,358`), gravando cada execução em `sincronizacoes_execucoes`
(`index.ts:327,341`). Confirmado por consulta direta ao catálogo do Postgres em produção
(`information_schema.tables`) que as 260 tabelas públicas têm RLS habilitada e, cruzando com `grep -rl`
em `src/`, que **apenas `espelho_fornecedores` tem tela** (`src/components/admin/suppliers-manager/`).
`espelho_transportadoras`, `espelho_colaboradores` e `sincronizacoes_execucoes` não aparecem em nenhum
arquivo de `src/` — zero ponto de entrada na UI.

## O que falta (auditoria)

1. Estender `suppliers-manager` (ou criar aba irmã) para listar transportadoras e colaboradores
   espelhados, no mesmo padrão de `suppliers-from-singu.ts`.
2. Uma tela (ou seção dentro de `/admin/conexoes`) mostrando o histórico de `sincronizacoes_execucoes`:
   última execução por fonte, status (sucesso/erro), linhas sincronizadas/desativadas.

## Camadas afetadas

- Front: `src/components/admin/suppliers-manager/` (estender) ou nova seção em `/admin/conexoes`.
- Backend: nenhuma mudança — `sincronizar-cadastros-externos` e as 4 tabelas já existem e já rodam.

## Regras de negocio

- Mesma regra de hoje para fornecedores: dados só-leitura, vindos de cadastro externo (Singu/DP),
  nunca editáveis na tela.

## Raio de impacto

- Hoje ninguém do negócio vê se a sincronização de transportadoras/colaboradores está rodando ou
  falhando — só descobre via SQL direto ou quando um pedido referencia um transportador inexistente.

## Dependencias

- Nenhuma — os dados já existem e já são populados pelo cron.

## Criterio de aceite

- Admin consegue ver, sem SQL, as linhas atuais de `espelho_transportadoras` e `espelho_colaboradores`
  e o resultado (OK/erro, contagem) da última execução de cada uma das 3 fontes.

## Estado final

- NAO INICIADO
