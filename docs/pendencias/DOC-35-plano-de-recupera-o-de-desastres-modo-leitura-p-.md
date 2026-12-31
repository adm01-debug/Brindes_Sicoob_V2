# DOC-35 — Plano de recuperação de desastres (modo leitura, página de manutenção, teste de restauração)

- Origem: Tema E — Observabilidade, SLO, SLA, DR, Go-Live, flags (Documentação funcional)
- Status auditoria: PRONTO (24/12/2026) | Prioridade: P2 | Esforco: M
- Impacto no negocio: numa falha grave não há procedimento testado; RTO de 2 h e RPO de 24 h não comprovados.

## Estado real conferido

Do `docs/DR.md` existia a **capacidade de recuperação**: RTO/RPO definidos, restore lógico provado em
13/12/2026 (23,1 MB, 305/305 tabelas, 371.501 linhas), procedimento em `RUNBOOKS/DATABASE_RESTORE.md`.
Faltava o **controle para o restore não ser contaminado** — e é isso que foi construído:

| Item | Implementação |
| --- | --- |
| Flag de modo leitura | `feature_readonly_mode` em `SYSTEM_FEATURES` (`src/lib/system-features.ts`), default `false` |
| Switch no admin | `SystemFeatureToggles.tsx` — rótulo "Modo leitura (incidente/restore)" |
| Leitura das fontes | `ReadonlyModeContext` (flag + `public/maintenance.json`); o arquivo estático vale com o banco fora do ar |
| Banner | `ReadonlyModeBanner`, montado em `MainLayout.tsx` acima do conteúdo |
| Página estática | `public/maintenance.html` — sem JS, sem Supabase, mesmo padrão do `offline.html` |
| Gate de CI | `scripts/check-readonly-mode.mjs` — flag sem leitor e `maintenance.json` commitado reprovam o PR |
| Procedimento | `docs/DR.md` §3.1 (modo leitura) e §3.2 (página estática), incluído nos cenários A e B |

Decisão de desenho, explícita: só o papel `dev` escreve com o modo ligado — é quem conduz o incidente.
Administrador e gestor não passam, porque o risco do cenário é alguém operando durante a recuperação.

Limite declarado: o banner é barreira **de aplicação**. O banco continua aceitando escrita de quem
tem JWT; parar escrita de fato exige `revoke` no Postgres, no mesmo passo do restore. Não foi feito
porque policy lida com flag, escrita no meio de um incidente, é mais arriscada que o problema.

## O que falta (auditoria)

flag e banner de modo leitura, página estática, roteiro e evidência de restore (PITR depende do plano Supabase).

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

## Criterio de aceite

- [x] Flag e switch que suspendem escrita, visíveis ao admin
- [x] Aviso em todas as telas internas enquanto suspenso
- [x] Página estática que funciona sem banco
- [x] Gate de CI contra flag decorativa e contra arquivo de manutenção commitado
- [x] Procedimento escrito em `docs/DR.md`
- [ ] Ensaio completo ligar → restaurar → desligar contra produção — não executado nesta passagem

## Estado final

- PRONTO (24/12/2026) para os itens acima; o ensaio contra produção fica registrado em `docs/DR.md` §4.
- Verificado: `npx vitest run tests/lib/readonly-mode.test.ts tests/scripts/check-readonly-mode.test.ts`
  → **12/12**; `check-eslint-baseline` sem regressão (o primeiro rascunho do banner chamava o hook
  depois de um `early return` e o gate pegou); `check-typecheck-baseline` 0/0; `actionlint .github/workflows/ci.yml` OK.
