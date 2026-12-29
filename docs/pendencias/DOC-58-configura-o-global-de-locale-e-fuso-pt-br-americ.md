# DOC-58 — Configuração global de locale e fuso (pt-BR / America/Sao_Paulo)

- Origem: Tema H — Demais documentos (order-workflow, SICOOB_TESTING, SCOPE, testing, locale, guias) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: datas por extenso e relativas podem sair em ingles; janelas de "Nao Perturbe" e resumos podem cair 3 h fora em relacao a Brasilia.

## Estado real conferido (22/12/2026)

IMPLEMENTADO (2026-12-22). Conferido o checklist de `docs/CONFIGURACAO_LOCALE_PT_BR.md`:

- `src/components/ui/calendar.tsx` ja usa `locale={ptBR}` (linhas 6 e 16).
- `src/lib/date-utils.ts` ja existe (formatDate, formatDateTime, formatDateRelative, formatDateSmart etc.) com 43 testes (`tests/lib/date-utils*.test.ts`).
- Fuso: as edge functions de notificacao ja convertem para `America/Sao_Paulo` (`dispatch-notification-queue/notification-channels.ts` — `dentroDoDnd`, `fimDoDnd`, `proximoResumo`) e o financeiro usa `SICOOB_FINANCIAL_TIME_ZONE` em `useOrderPayments.ts`. O backend (Deno) roda em UTC e a conversao e feita no ponto de uso; nao foi necessario adicionar `date-fns-tz` no front (nao ha outro ponto com janela horaria).
- Faltava o locale padrao global do date-fns: criado `src/lib/locale-config.ts` (`setupLocale()` -> `setDefaultOptions({ locale: ptBR, weekStartsOn: 0 })`) e chamado no arranque em `src/main.tsx`.

## O que faltava (auditoria)

concluir o checklist: `locale-config.ts` + chamada em `main.tsx` (itens 7 e 8).

## Camadas afetadas

- `src/lib/locale-config.ts` (novo)
- `src/main.tsx`
- `tests/lib/locale-config.test.ts` (novo)

## Criterio de aceite

- `format`/`formatDistance` sem locale explicito saem em pt-BR.
- `setupLocale()` roda antes do primeiro render em `src/main.tsx`.
- coberto por teste em `tests/lib/locale-config.test.ts`.

## Estado final

IMPLEMENTADO e testado (45 testes verdes nos 3 arquivos de data/locale; `tsc` limpo).
