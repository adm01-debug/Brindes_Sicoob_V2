# PLB-49 — Central de ajuda e suporte com links mortos e botões sem ação

- Origem: Início, navegação e ajuda (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o usuário clica em "Ajuda" e não acontece nada, e o atendimento fica todo no telefone.

## Estado real conferido

A Central de Ajuda já existia: `src/pages/HelpCenterPage.tsx`, registrada em `src/routes/config/tools.ts:11`,
com `QUICK_PATHS`, `FAQ`, `HelpHero`, `HelpGuidance`, `KeyboardShortcuts`, `PageSEO path="/ajuda"` e **links
reais** (sem `href="#"`). Metade da ficha estava feita.

Faltava a outra metade: **o canal de suporte com protocolo não existia**. Conferido por grep: nenhuma tabela
`support_*`/`tickets`, nenhuma edge `support-*`, nenhum serviço, nenhum hook e nada em `HelpCenterPage` que
abrisse chamado. O atendimento só existia por telefone — como a ficha descreve.

## O que falta (auditoria)

Nada. Implementado ponta a ponta:

| Camada | Arquivo |
|---|---|
| Banco | `supabase/migrations/20261224120000_plb49_canal_de_suporte_com_protocolo.sql` |
| Serviço | `src/services/supportTicketsService.ts` |
| Hook | `src/hooks/useSupportTickets.ts` |
| UI | `src/components/support/SupportTicketPanel.tsx` |
| Tela | `<SupportTicketPanel />` montado em `src/pages/HelpCenterPage.tsx` |

## Camadas afetadas

- Banco: `support_tickets`, `support_ticket_events`, sequence `support_ticket_seq`, RPCs
  `support_open_ticket`, `support_reply_ticket`, `support_update_ticket`.
- Front: `HelpCenterPage` → `SupportTicketPanel` → `useSupportTickets` → `supportTicketsService` → RPC.
- Sem edge function nova: a escrita já passa por RPC `SECURITY DEFINER`, que é o caminho nativo do portal.

## Regras de negocio

- **Protocolo obrigatório**: trigger `support_ticket_before_write` carimba `SUP-<ano>-<sequencial>` na
  inserção, seguindo o mesmo padrão de `20261210120000_plb27_ocorrencias_de_pedido.sql`. O cooperado guarda o
  número e cita em qualquer contato.
- **Autor é sempre a sessão**: as RPCs usam `auth.uid()` e recusam `NULL`; o corpo da chamada nunca escolhe o
  autor.
- **Antifraude de volume**: 20 chamados abertos por usuário é o teto; ao bater, `support_open_ticket` levanta
  `support_ticket_limit` em vez de aceitar em silêncio.
- **Quem vê o quê**: RLS mostra os próprios chamados ao cooperado e todos ao supervisor
  (`public.is_supervisor_or_above()`).
- **Nunca pedir segredo**: o formulário deixa explícito "Nunca inclua senha, token ou codigo de
  autenticacao".
- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Tela `/ajuda`, hoje com 1 componente novo no fim do `<main>`, depois de `HelpGuidance`.
- Duas tabelas novas em `public`, ambas com RLS + grants na mesma migration; `anon` revogado.
- Nenhum consumidor existente tocado. Nenhuma tabela legada alterada.

## Dependencias

- `public.is_supervisor_or_above(_user_id uuid DEFAULT auth.uid())` (existe desde `20260425202806:14`).
- `AuthContext` para o gate de login.

## Criterio de aceite

- [x] Central de Ajuda acessível em `/ajuda`, com FAQ sobre quantidade, arte, verba e entrega.
- [x] Botão "Abrir chamado" com handler real (não `href="#"`).
- [x] Chamado grava no banco e recebe protocolo legível.
- [x] Lista de chamados com status e data em `America/Sao_Paulo`.
- [x] Estados de carregando, erro e vazio implementados.
- [x] Sem sessão: mostra gate de login em vez de formulário quebrado.
- [x] `tsc --noEmit` limpo; `eslint` sem erro (1 aviso de tamanho de função).

## Estado final

- **Código**: PRONTO. `tsc --noEmit -p tsconfig.app.json` sem saída; `eslint` nos 4 arquivos tocados: 0 erros,
  1 `max-lines-per-function` (aviso). `node scripts/check-migration-immutability.mjs` → nenhuma migration
  existente alterada.
- **Banco**: migration **não aplicada** em produção. Entra pelo caminho oficial (regra 8) e precisa de
  aprovação do dono antes do merge.
- **Runtime**: NÃO VERIFICADO — sem credencial local não há como abrir chamado de verdade. A verificação
  possível foi de tipo, lint e imutabilidade.
