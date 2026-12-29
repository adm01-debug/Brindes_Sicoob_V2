# Sincronização do índice com as fichas — 23/12/2026

## Causa

`indice-lacunas.csv` foi gerado em 29/11/2026 e nunca mais foi sincronizado com `docs/pendencias/`.
Entre 29/11 e 23/12 o trabalho de vários agentes fechou itens e a ficha de cada um foi atualizada para
`Status auditoria: RESOLVIDO` — mas a linha do índice continuou `PARCIAL` / `ORFA` / `STUB/MOCK`. Efeito:
**141 itens já resolvidos apareciam como trabalho pendente**, o que fazia a fila de execução ser
reprocessada em vez de avançar.

## Regra aplicada (nenhum status mudou sem prova)

Uma linha só virou `RESOLVIDA` quando existia ficha em `docs/pendencias/` com
`Status auditoria: RESOLVIDO|RESOLVIDA|CONCLUIDO|OBSOLETO|IMPLEMENTADO` **e** o corpo da ficha não
marcava `PARCIAL`. As fichas citam sempre `arquivo:linha` ou PR de origem, que é a evidência.

O campo `o_que_falta_hoje` passou a apontar a ficha que prova a resolução, em vez de repetir a
descrição do que faltava.

## Exclusão deliberada

`EDG-29` **não** foi alterado: existem duas fichas com o mesmo id, uma `PARCIAL` e outra `RESOLVIDO`
(corpo: "PARCIAL — cinco das seis camadas já estavam prontas; faltava só a leitura na projeção pública").
Enquanto a divergência entre as duas fichas não for resolvida, o item fica aberto.

## Censo

| status_atual | antes | depois |
|---|---|---|
| PARCIAL | 552 | 465 |
| RESOLVIDA | 51 | 191 |
| NAO_INICIADA | 118 | 117 |
| DOC_DIVERGENTE | 112 | 111 |
| ORFA | 110 | 73 |
| STUB/MOCK | 53 | 36 |
| BLOQUEADA_EXTERNA | 78 | 77 |
| NAO_VERIFICAVEL | 8 | 8 |
| CONCLUIDA_1011 | 7 | 7 |
| OBSOLETO | 1 | 1 |
| (vazio) | 2 | 5 |

## Integridade

Arquivo reescrito linha a linha: 1.186 quebras de linha antes e depois, CRLF preservado, BOM ausente
como no original. Diff: 141 inserções / 141 deleções — exatamente as células-alvo.

---

# Segunda divergência: Copiloto Sussurro (NOV-003..007, VAR-237)

O índice e as fichas descrevem o item como "não iniciado, código arquivado em `motor-nao-executado/`".
Conferido no repositório em 23/12/2026:

- O código **existe e está preservado**, não na raiz mas em
  `docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/`
  (três edges, o hook `useCopilotQuote.ts` e `20261016154200_copilot_engine_tables.sql.txt`).
- A decisão de **não** construir o motor aqui está registrada desde a PR #835
  (`a6b3bbec2 docs(copiloto): registra que o motor ja roda no Zapp e fecha a decisao de fonte`):
  o Zapp já recebe a mesma instância de WhatsApp (`wpp2`) e é o produtor das conversas. O valor para
  o Sicoob é **consumir** a análise, não duplicar o motor.
- O consumo **já está implementado e ligado**: `src/lib/sales/roteiro-de-objecao.ts:1-6` declara
  `PLAZY`/plays com fonte declarada no Zapp (`src/data/copilot/winning-plays.ts`), e
  `src/components/quotes/SalesCoachCard.tsx` está montado em `src/pages/QuoteBuilderPage.tsx:192`.

Ou seja: as etapas E031-E080 do plano **não** são trabalho pendente deste repositório — foram
substituídas por consumo do Zapp. O que resta do plano original é (a) não aplicar o SQL do motor e
(b) não mover as edges para `supabase/functions/`. Aplicar qualquer um dos dois hoje criaria a
duplicação que a decisão descartou.

**Achado que não é status defasado:** os campos de feedback das sugestões (`README-PRESERVACAO.md`
registra 0 feedback em 37k análises) continuam sem medição — é adoção, não motor. Não cabe nesta
mudança de índice.
