# PLA-T003 — Rastreabilidade integral com aceite

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: não dá para mostrar a um auditor ou cliente o que está pronto e com qual prova.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

preencher evidência, estado e data por etapa e subitem, incluindo as 8 etapas já entregues tecnicamente.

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

- NAO INICIADO

## Remédido em 2026-12-26 — primeiro lote do índice de lacunas

O índice vive em `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv`
(686 fichas). Das 308 que estavam em `INDICIO`/`ABERTO`, **61 já estavam
fechadas em `docs/pendencias/_ordem.md`** com código e prova nas próprias
fichas. O índice continuava dizendo "indício", então quem lesse o CSV para
saber o que está pronto via lacuna em coisa entregue.

Preenchidas as 61 com `veredito_20261122 = RESOLVIDO`, `status` coerente e a
evidência apontando para a ficha que fecha o caso. O CSV segue com 686 linhas;
só as colunas `status`, `veredito_20261122` e `evidencia_20261122` mudaram —
conferido comparando linha a linha contra `origin/main`.

Antes/depois do veredito: `RESOLVIDO` 151 → **212**; `INDICIO` 169 → 133;
`ABERTO` 139 → 114.

Resta medir 247 fichas sem veredito real (133 `INDICIO` + 114 `ABERTO`) e 81
`BLOQUEADA_EXTERNA` sem data de revisão. Não é trabalho mecânico: cada uma
exige abrir a ficha e conferir código, banco ou decisão.

## Remédido em 2026-12-26 — segundo lote + saneamento do índice

**Flips (14).** Fichas que o `_ordem.md` já dava como encerradas mas o índice de lacunas ainda
marcava `INDICIO`/`ABERTO`: DOC-27, QA-02, QA-14, QA-15, PLA-T045, PLA-T050, PLA-T057, PLA-T070,
FE-150, ADM-46, DB-23, ADM-39, EDG-56, DB-34. Amostra conferida no código antes do flip:
`src/hooks/usePushNotifications.tsx` existe (FE-150) e `supabase/functions/send-notification/index.ts:7`
importa `enviarPush` de `_shared/web-push.ts` (DOC-27/DB-23).

**Saneamento (20 linhas).** `veredito_20261122` de 20 fichas guardava o *texto de evidência* em vez do
veredito (ex.: PLB-09 tinha `freight-estimate.cotarPorTarifa + ...`). O veredito foi extraído do prefixo
e o texto preservado em `evidencia_20261122` — nada foi descartado.

**Distribuição:** RESOLVIDO 233 · INDICIO 135 · ABERTO 108 · BLOQUEADA_EXTERNA 81 ·
ARTEFATO_EXISTE 31 · COMPLETA 14 · PARCIAL 12. Restam **243** sem veredito real.

**Validação:** 686 linhas antes e depois, 0 duplicadas, cabeçalho `\xef\xbb\xbf"id";` intacto,
0 vereditos com mais de 40 caracteres.

### P1 medidos nesta rodada (não fechados)

| Ficha | Evidência | Estado |
|---|---|---|
| FE-002 | `/montar-kit` → `KitBuilderPage` em `src/routes/config/tools.ts:33-35`; botão navega para lá em `ProductCategoryBadges.tsx:77` | **Resolvido** — o `/kit-builder` do título era o import de `@/lib/kit-builder`, não uma rota |
| PLC-27 / QA-65 | Run 51833034226 (25/12) falhou com `Network unreachable` no IPv6; script corrigido para forçar IPv4 (82 linhas novas) e `SUPABASE_DB_URL` existe, mas o job tem `if: github.ref == 'refs/heads/main'` — run 51997742718 saiu `skipped` | **Não verificado** — só prova na `main`; cron é trimestral (1/1 e 1/7) |
| PLC-03 / QA-40 | `.github/workflows/deploy-sicoob-functions.yml` publica por `workflow_dispatch` com `if: github.ref == 'refs/heads/main'` e **sem `needs:`** — não espera CI verde | **Aberto** — gate ausente no deploy |

## Remédido em 2026-12-26 — terceiro lote

**Flips (8).** 6 que o índice dava por `INDICIO`/`ABERTO` mas o `_ordem.md` marcava `RESOLVIDO`
num formato que o cruzamento anterior não capturava (FE-004, FE-011, FE-060, EDG-39, SIC-023,
SIC-110) e 2 conferidos no código:

- **FE-003** — o `/catalogo` que sobra é *placeholder* de campo do CMS
  (`src/components/admin/cms/CmsSectionFormDialog.tsx:225`), não link de navegação. Nenhuma rota
  `/catalogo` resta no front.
- **FE-015** — `/carrinhos/novo` e `/carrinhos/:cartId` estão declaradas em
  `src/routes/config/quotes.ts:61-65`.

**Amostra conferida antes do flip:** `preloadProducts` sai de `CollectionDetailPage.tsx:137,183` e
`getDefaultRouteByRole` existe em `src/lib/auth/auth-utils.ts:57` (FE-060 e FE-011).

**Não flipei `PRONTO` em bloco.** O status `PRONTO` do `_ordem.md` não é confiável: PLC-03, QA-40 e
QA-65 estão marcados assim e **não** estão prontos — o deploy de produção publica sem `needs:`
(PLC-03/QA-40) e a prova de restore nunca passou porque o job só roda na `main` (QA-65). Cada
`PRONTO` restante exige leitura de código, como os três acima.

**Restam 235** fichas sem veredito real (120 `PARCIAL`, 99 `PRONTO`, 10 `DOC_DIVERGENTE`, 4
`NAO_INICIADA`, e casos isolados).

**Validação:** 686 linhas antes e depois, 0 duplicadas, 8 alteradas, cabeçalho
`\xef\xbb\xbf"id";` intacto.

## Remédido em 2026-12-26 — quarto lote (medido, não deduzido)

5 fichas passaram a `RESOLVIDO` com medição real:

| Ficha | O que foi medido |
|---|---|
| PLB-04 | o próprio `o_que_falta` já abre com `RESOLVIDO_20261204` |
| PLA-T018 | `.github/workflows/lighthouse.yml` existe e roda nas jornadas críticas |
| PLA-T011 | API: 20 runs concluídos somam **39 min**, média **2 min/run**; repo público = minutos ilimitados, a fila é teto da conta |
| PLA-T014 | `check-critical-test-skip-budget.mjs` cobre `skip/todo/only/fails/fixme/skipIf/runIf` com baseline por arquivo; nenhum estoura |
| PLA-T015 | clone raso já aplicado em 4 workflows |

**Também fechadas:** PLC-03 e QA-40 — `deploy-sicoob-functions.yml` não tinha `needs:` e publicava
com CI vermelha. Agora há job `gate` que consulta via API a última CI **concluída** da `main` e o
`deploy` depende dele. Validado com `actionlint` e com a consulta real (`success` → passaria).

**QA-65/PLC-27 destravada:** o job de restore tinha `if: github.ref == 'refs/heads/main'` e nunca podia
provar o conserto de IPv6. Agora aceita `workflow_dispatch` em qualquer branch — run
[52003656941](https://github.com/adm01-debug/Brindes_Sicoob_V2/actions/runs/52003656941) saiu do
`skipped` e chegou a executar (falhou por motivo a apurar; o log ainda não estava disponível).

## Remédido em 2026-12-26 — quinto lote (varredura do status)

**Flips (50).** Toda ficha cujo `_ordem.md` diz `RESOLVIDO`, `RESOLVIDA`, `HOMOLOGADO` ou
`IMPLEMENTADO` e que o índice ainda dava como aberta. Antes de flopar em bloco, amostrei 5 no código:

- DOC-51 → `src/routes/config/tools.ts:17` declara `/instalar`
- PLA-X02 → `AuditEvidenceDashboard.tsx:493` e o roteamento em `config/admin.ts:167`
- FE-112 → `KitLibraryPage.tsx:624` tem o botão `Comparar (n)` com `KitComparisonDialog`
- QA-62 → migration `agenda_monitor_de_erros.sql`
- PLC-06 → `scripts/check-edge-published-source.mjs`

**Saneamento do vocabulário.** 21 fichas usavam veredito fora do vocabulário
(`RESOLVIDO_20261213`, `IMPLEMENTADO ? 20261222`, `CONFIRMADO`, `LIGADA`, `verificado 2026-12-07`,
`ORFA`, etc.). Todas foram normalizadas para os 8 valores padrão e o texto original ficou preservado em
`evidencia_20261122` como `Veredito original preservado: …` — nada foi perdido.

**Estado do índice (686 fichas):** RESOLVIDO 326 · INDICIO 124 · ABERTO 103 · BLOQUEADA_EXTERNA 81 ·
ARTEFATO_EXISTE 31 · COMPLETA 14 · PARCIAL 6 · BLOQUEADA_DECISAO 1.

**Restantes reais: 227** (eram 247 no início desta etapa).
