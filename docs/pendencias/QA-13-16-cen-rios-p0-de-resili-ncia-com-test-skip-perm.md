# QA-13 — 16 cenários P0 de resiliência com `test.skip` permanente (UX de degradação não implementada)

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P1 | Esforco: G
- Impacto no negocio: com o Bitrix ou o CRM fora do ar, o vendedor pode perder o orçamento ou ficar travado, e isso nunca foi testado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

implementar a UX de degradação (fila de retry do Bitrix, cache de catálogo, banners) e remover os skips.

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

---

## Fechamento (auditoria 2026-12-24)

A ficha supunha que "a UX de degradação não existe". Ela existe — o que estava quebrado era outra coisa:
os cenários apontavam para **rotas que não existem** e o `test.skip` escondia isso. Corrigido, não mascarado.

### O que foi destravado

| Spec | Antes | Agora | Por que estava desligado |
| --- | --- | --- | --- |
| `05-admin-down.spec.ts` — full-op-diagnostics 500 | `test.skip`, rota `/admin/diagnostico` | `test`, rota `/admin/seguranca/chaves` | a rota `/admin/diagnostico` não existe; o painel `FullOpDiagnosticsPanel` é montado em `AdminSegurancaChavesPage.tsx:73`, servido por `src/routes/config/dev.ts:72` |
| `05` — connections-hub MCP 401 | `test.skip`, sem rota de erro | `test`, `/admin/conexoes` + `Sel.app.errorSurface` | `AdminConexoesPage` não renderiza banner global; os painéis de conexão usam toast, que `errorSurface` cobre (`selectors.ts:303`) |
| `05` — todas as functions 503 | `test.skip`, rota `/admin` | `test`, `/admin/sicoob` | a rota índice `/admin` nunca foi registrada em `src/routes/config/` |
| `04` — dupla submissão | `test.fixme` com corpo vazio | teste real, intercepta a RPC | corpo nunca foi escrito |

### Defeito de produção encontrado e corrigido

`QuoteConvertToOrder.tsx` chamava `handleConvert` direto no `AlertDialogAction`. O `disabled={isConverting}`
vem de `useMutation` e só vira `true` **no próximo render**, então dois cliques no mesmo tick passavam os
dois. A RPC era chamada duas vezes e o segundo `toast.success("Pedido #… criado")` aparecia duplicado.

A defesa no banco sempre existiu e continua:

- `supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql:75` — `FOR UPDATE` no orçamento;
- `:91-95` — se já há pedido para o `source_quote_id`, devolve o existente sem criar outro;
- `:36` — `ux_sicoob_orders_source_quote`, índice único parcial.

Ou seja: **nunca houve risco de pedido duplicado**, só de UX confusa. O fix adiciona `useConversaoUnica`
(`useRef` + reset quando a mutação termina) e o `data-testid="quote-convert-confirm"` para o teste.

### Prova de que o teste pega a regressão

Removendo as duas linhas da guarda, o teste unitário falha com
`expected "vi.fn()" to be called 1 times, but got 2 times`; restaurando, volta verde. O teste não é decorativo.

### Verificação executada

| Comando | Resultado |
| --- | --- |
| `npx vitest run tests/components/quotes/QuoteConvertToOrder.doubleclick.test.tsx` | **3/3** |
| `npx vitest run tests/components/quotes/` | **87/87**, 20 arquivos |
| `npx tsc --noEmit -p tsconfig.app.json` | **exit 0** |
| `npx eslint` nos 5 arquivos tocados | **0 erros, 0 warnings** |
| `node scripts/check-critical-test-skip-budget.mjs` | **20/21**, exit 0 |

Orçamento de skips: `05-admin-down` baixou de **3 para 0**; `04-checkout-blocked` subiu de 1 para 2 porque
o novo cenário roda de verdade e depende de sessão E2E (documentado no próprio script, não escondido).

### O que continua aberto e por quê

| Cenário | Motivo |
| --- | --- |
| `04` rollback após dedução de estoque (`fixme`) | exige um orçamento cujo estoque já foi deduzido e uma falha injetada no meio da transação; sem banco efêmero com seed próprio não há como montar, e inventar `expect(true)` seria verde falso — o que o próprio README da pasta proíbe |
| `03` CRM bridge offline | depende de sessão + bridge externo |
| `06`, `07` | dependem de `E2E_USER_EMAIL`/`E2E_USER_PASSWORD`, que são segredo do dono, não código |

Os três primeiros são limitações de **ambiente**, não de implementação: o código de degradação está no
lugar e os testes existem com `skip` condicional a credencial.
