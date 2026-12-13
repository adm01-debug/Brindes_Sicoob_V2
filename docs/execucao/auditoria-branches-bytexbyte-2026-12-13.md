# Auditoria byte a byte das branches — 2026-12-13

Medição feita sobre `main` em `c46e91647`, antes da varredura o repositório tinha **23 branches remotas**
(10 com PR aberta, 13 sem PR). Esta auditoria responde uma pergunta só: **alguma branch sem PR carrega
trabalho que não existe na `main`?**

Método: para cada branch, `git diff --name-only origin/main...origin/<branch>` lista o que ela mexeu;
cada arquivo foi comparado por **sha do blob** (`git rev-parse <rev>:<arquivo>`) contra a `main`. Nos
arquivos divergentes, `git diff origin/<branch>..origin/main` mostra se sobrou linha exclusiva da branch
(`^-`) ou se a `main` é a versão mais nova (`^+`). No índice de lacunas, a comparação foi por **id**, não
por linha, porque o arquivo mudou de formato (CSV sem aspas -> CSV com aspas) e diff textual acusaria 687
diferenças de forma.

## Resultado

**Nenhuma das 13 branches sem PR tem trabalho exclusivo.** Onze eram versões antigas de trabalho já
mergeado; duas são branches de automação.

### Arquivadas e removidas (11)

Cada uma recebeu tag `arquivo/20261213/<nome>` enviada ao GitHub antes da remoção — o commit continua
alcançável e recuperável, nada foi perdido.

| Branch | O que era | Por que não perde nada |
|---|---|---|
| `claude/chore-encerra-p1-evidencia-lote1-261212-0147` | Índice de lacunas + evidências de DOC-05/SIC-022 | ids 0 ausentes; `main` tem os mesmos itens com status mais avançado (DOC-05 `RESOLVIDO`) |
| `claude/chore-sic022-status-medido-261213-1000` | Status medido do SIC-022 + edge manifest | 32 de 41 arquivos idênticos; os 9 restantes são versões anteriores (workflow, `config.toml`, `apply-sicoob-migrations`, `types.ts`) |
| `claude/feat-edg12-cor-vendedor-261213-0700` | EDG-12 cor do vendedor + retry Bitrix | migrations `20261212010000` e `20261212020000` presentes na `main`; `types.ts` da branch tem assinatura RPC já substituída |
| `claude/feat-edg17-roteador-webhooks-261213-0745` | EDG-17 roteador de webhooks | migrations `20261212030000` e `20261212170000` na `main`; a edge da branch não tem o logging estruturado que a `main` já tem |
| `claude/feat-pla-t097-candidato-release-261213-0900` | Candidato de release (só docs) | 0 linha exclusiva; apenas índice e manifesto, ambos mais novos na `main` |
| `claude/feat-plb19-competencia-marca-261213-0710` | PLB-19 competência de marca | migration na `main`, com a correção de InitPlan `(select auth.uid())` aplicada depois |
| `claude/feat-plb43-conciliacao-tripla-261212-0645` | Primeira versão do PLB-43 | a versão final é a #932 (`...-1540`); `types.ts` e allowlist da branch são anteriores |
| `claude/feat-sic026-alcada-orcamento-261212-0650` | SIC-026 alçada no orçamento | subconjunto puro: `main` contém tudo o que a branch tem |
| `claude/fix-edg55-lista-fonte-preservada-261213-0430` | Primeira correção do EDG-55 | superada pela #950 e pela #966, que trazem os mesmos 8 arquivos com a lista de 11 `source-only` corrigida |
| `claude/fix-ledger-drift-conteudo-vazio-261213-0930` | Correção do ledger vazio | 24 de 26 arquivos idênticos; só manifesto e README do arquivo morto diferem, ambos mais novos na `main` |
| `computador_local` | Ponteiro de máquina local | 0 commits à frente da `main`, ancestral direto dela |

### Preservadas (2)

- `contexto` — branch regerada a cada 10 min pelo workflow `contexto.yml`; o próprio `README.md` diz
  "não edite nem abra PR desta branch". É mecanismo de contexto para agentes, não trabalho de agente.
- `automation/inventario-estado` — escrita pelo workflow `inventario-estado-semanal.yml`. A `main` já
  carrega a medição de 12/12 (116 edges) contra a de 07/12 (110 edges) desta branch.

### Achado de status (1)

`automation/inventario-estado` marcava **PLC-34 (Sentry inativo) como `RESOLVIDO`** com evidência
`INDICIO`. A `main` corrigiu para `BLOQUEADA_EXTERNA` em #910, medindo a CSP publicada: o domínio
`*.ingest.sentry.io` **não** está liberado. A `main` está certa — a branch era otimista, não havia
trabalho de implementação perdido.

## Depois

23 branches -> **12** (10 com PR aberta, `contexto`, `automation/inventario-estado`). A `main` segue com
687 itens no índice de lacunas; nenhum id desapareceu em nenhuma comparação.