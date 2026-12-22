# DB-44 — Sincronização de cadastros externos: colaboradores e o log de execução sem tela

- Origem: Auditoria direta de banco (achado em 10/12/2026, fora do índice histórico de 685 itens)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P

## Estado real conferido

A edge `sincronizar-cadastros-externos` (`supabase/functions/sincronizar-cadastros-externos/index.ts`)
roda em cron (migration `20261203010000_espelho_de_cadastros_externos.sql:233`) e espelha 3 fontes
externas em `espelho_fornecedores`, `espelho_transportadoras` e `espelho_colaboradores`
(`index.ts:80,214-220,265-271,355,358`), gravando cada execução em `sincronizacoes_execucoes`
(`index.ts:327,341`).

**Correção de 10/12/2026 em relação à primeira versão deste ticket:** `espelho_transportadoras` **não**
é órfã — `src/lib/carriers-for-destination.ts` e `fetchTransportadorasFromEspelho`/
`fetchTarifasFromEspelho` (`suppliers-from-singu.ts:141,174`) já a consomem para o cálculo de frete do
construtor de kits. Confirmado por `grep -rln "fetchTransportadorasFromEspelho" src/` antes de reabrir o
achado. Só `espelho_colaboradores` e `sincronizacoes_execucoes` continuam com **zero** referência em
`src/` (confirmado por `grep -rln` isolado em cada nome, sem resultado).

## O que falta (auditoria)

1. `espelho_colaboradores` não tem nenhum consumidor de negócio conhecido ainda — antes de dar tela,
   decidir se algum fluxo (ex.: atribuição de pedido a colaborador do DP) deveria lê-la; se não houver
   uso de negócio identificado, considerar só expor via item 2 (não vale tela dedicada para um cadastro
   que nada consome).

~~2. Uma seção mostrando o histórico de `sincronizacoes_execucoes` — implementado em 2026-12-10,
   `ExternalConnectionsSyncLogPanel`.~~

## Camadas afetadas

- Front: `/admin/conexoes` (nova seção) ou `src/components/admin/suppliers-manager/` (aba irmã).
- Backend: nenhuma mudança — `sincronizar-cadastros-externos` e as tabelas já existem e já rodam.

## Regras de negocio

- Mesma regra de hoje para fornecedores: dados só-leitura, vindos de cadastro externo (Singu/DP),
  nunca editáveis na tela.

## Raio de impacto

- Hoje ninguém do negócio vê se a sincronização está rodando ou falhando — só descobre via SQL direto.
  `espelho_colaboradores` sem consumidor é um risco menor (dado parado, não dado invisível que devia
  estar na tela).

## Dependencias

- Item 1 depende de uma decisão de negócio (que fluxo, se algum, deveria usar colaboradores).
- Item 2 não tem dependência — os dados já existem e já são populados pelo cron.

## Criterio de aceite

- Admin consegue ver, sem SQL, o resultado (OK/erro, contagem) da última execução de cada uma das 3
  fontes de sincronização.

## Estado final

- NAO INICIADO
- PARCIAL em 2026-12-10 (PR db44-painel-sincronizacao): item 2 implementado —
  `ExternalConnectionsSyncLogPanel` (antes um stub vazio já importado e renderizado em
  `/admin/conexoes`, zona Saúde) agora lê `sincronizacoes_execucoes` (via `untypedFrom`, tabela ainda
  fora de `types.ts` — mesmo drift do PLC-19) e mostra, por alvo (fornecedores/transportadoras/
  colaboradores), status, contagens e "nunca executado" quando não há linha. Item 1
  (`espelho_colaboradores` sem consumidor de negócio) continua aberto — decisão do dono.
- RESOLVIDO em 2026-12-22: item 1 atendido — `src/services/admin/UserService.ts:60-65` consome
  `espelho_colaboradores` por `email_corporativo` para enriquecer `profiles` com cargo, departamento,
  matricula e status (comentario DAT-02; falha do espelho nao derruba a lista). Item 2 ja estava em
  `ExternalConnectionsSyncLogPanel`.
