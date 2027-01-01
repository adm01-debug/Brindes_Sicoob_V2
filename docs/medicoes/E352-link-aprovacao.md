# E352 - medicao do link publico de aprovacao

Data: 2027-01-01. Agente: copilot/52fb59f4. Sem alteracao de codigo.

## Decisao do dono (conflito na ordem)

- `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/DOMINIO/RESPOSTAS-DO-DONO.md:299-306` (27/12/2026):
  "EXCLUIR ESSA FUNCIONALIDADE EXAUSTIVAMENTE TANTO CODIGO, QUANTO UI, QTO DOCUMENTACAO, ESSA
  FUNCIONALIDADE E UMA ANOMALIA". A linha 440 (revista/colecao) diz "TIRAR".
- Nao e possivel afirmar pelos arquivos se essa ordem atinge o link publico de aprovacao de
  orcamento (`/proposta/:token`) ou apenas o link publico de orcamento para o cliente. A ordem
  E352 (secao 9) manda nao escolher pelo dono: registrar `DEPENDE E352` e nao alterar codigo.
- Portanto este ramo nao altera codigo, nao abre PR e nao junta nada.

## O que existe hoje (leitura de codigo)

| Ponto | Onde |
|---|---|
| Rota publica | `src/routes/config/public.ts:49` (`/proposta/:token`), alias `:77` (`/public/orcamento/:token/aprovacao`) -> `QuoteApprovalPage` |
| Guarda real | `supabase/functions/quote-approval/index.ts:96` (`get_public_quote_approval`) e `:112` (`submit_signed_quote_response`) |
| Link no cartao | `src/components/quotes/QuoteApprovalLinkCard.tsx:93` (`window.location.origin` + `/proposta/` + token) |
| Link no dialogo de envio | `src/components/quotes/QuoteShareDialog.tsx:25` (`window.location.origin`) |
| Link no hook | `src/hooks/useQuoteApproval.ts:25` (`window.location.origin`) |
| Link no e-mail | `supabase/functions/send-transactional-email/resolve.ts:175` (`${base}/proposta/${token}`; `base` = `publicAppUrl`, configurado em `index.ts:172`) |

- Nenhum dos pontos usa rota com login; a rota `/proposta/:token` e publica e a pagina chama a
  funcao de borda que usa `get_public_quote_approval` (sem sessao).
- Nao ha dominio oficial configurado no repositorio (`.env.production.example` so traz
  `VITE_SUPABASE_URL`). Endereco publicado citado: `https://brindes-sicoob-v2.vercel.app`.
  A origem do e-mail vem de `publicAppUrl` (parametro da funcao), nao de configuracao versionada.

## Producao (somente leitura, projeto cfmzkthhgliqelozlmwu)

| Funcao | Assinatura | md5 |
|---|---|---|
| `get_public_quote_approval` | `(text)` | `8bf9dac0331cc7860517c604fc2cb479` |
| `submit_signed_quote_response` | `(_token, _response, _response_notes, _signer_name, _signer_document, _signature_data_url, _signer_ip, _signer_user_agent)` | `84ab9ac4fde44f97cfe300d2638ddd00` |
| `submit_signed_quote_response` | `(_token, _response, _signer_name, _signer_document, _signature_data_url, _signer_ip, _signer_user_agent)` (sobrecarga antiga, 7 args) | `d5f8074c246744b2d64f3b9e2a008b39` |
| `apply_local_quote_approval_response` | 8 args | `9df7bad0a27f993a80c853fbfa3ebb0a` |
| `apply_local_quote_approval_response_core_20261013` | 8 args | `56aece523e7490dbaa041569768c316b` |
| `quote_approval_content_snapshot` | `(uuid)` | `f94eb5f5e323a063fc768b980f1a072b` |
| `quote_approval_public_items` | `(uuid)` | `e493dac2d72d8f3e84125acfe64abfaf` |

- A sobrecarga de 7 args continua em producao (criada em `20260922225000`); a de 8 args veio de
  `20261209133000_edg29_observacao_na_aprovacao_publica.sql`, exigida pela edge (`index.ts:112`
  envia `_response_notes`).
- Os md5 do banco de teste diferem dos de producao por espaco em branco do `pg_get_functiondef`
  (mesmo motivo citado na ordem): o corpo extraido do banco de teste e igual ao da migration.

## Medicao local (banco descartavel `e352-aprovacao`, apagado ao fim)

Banco Postgres descartavel com as tabelas de orcamento e as migrations `20260922225000`,
`20261118130600`, `20261213040000` e `20261230103000` (e650) aplicadas na ordem. Funcoes
`submit_signed_quote_response` (8 args) recriada do SQL de `20261209133000` (o `CREATE FUNCTION`
dependia de `CREATE OR REPLACE` na mesma versao).

| Caso | Resultado |
|---|---|
| T1 leitura publica token valido | `status=active`, `total=100`, `seller.name=Vendedor Teste` |
| T2 token inexistente | `NULL` |
| T3 token vencido | `NULL` |
| T4 token revogado | `NULL` |
| T5 orcamento vencido ha 2 dias | `NULL` |
| T6 grants de `anon` em `quotes`, `tokens` (select/insert) e funcoes | todos `false` |
| T7 `SET ROLE anon; SELECT count(*) FROM quotes` | `ERROR: permission denied for table quotes` |
| T8 `service_role` chama `submit_quote_response('tok-valido-1','approved','ok pelo link')` | `true`; orcamento `approved`, token `responded`, `responded_at` preenchido, 1 linha `public_response` no `quote_history` |
| T9 repetir a resposta no mesmo token | `false`; continua 1 linha de historico (sem efeito duplo) |
| T10 recusar (`rejected`, nota `preco alto`) | `true`; orcamento `rejected`, token `rejected`, nota gravada |
| T11 token vencido | `false` (recusado) |
| T12 token revogado / token inexistente | `false` / `false` |
| T13 orcamento vencido (ha 2 dias) | `false`; orcamento segue `sent`, token `active` |
| T14 orcamento com validade HOJE no fuso de Brasilia (e650) | `true`; orcamento `approved` (as vetores `CURRENT_DATE` foram trocados por dia de Sao Paulo nas 3 funcoes) |
| T15 resposta invalida (`talvez`) | `ERROR 22023: Resposta invalida.` |
| T16 assinatura com documento invalido / sem chave ativa | `22023: Dados da assinatura invalidos.` / `55000: Evidencia de assinatura nao configurada.` |
| T17 assinatura valida (chave de teste + `data:image/png;base64,iVBORw0KGgo...`) | `true`; token `responded`, `signer_name=Fulano de Tal`, `signature_algorithm=hmac-sha256-v1`, hash de 64 hex, `signed_at` preenchido |
| T18 `anon` chama `submit_quote_response` | `ERROR: permission denied for function submit_quote_response` |
| T19 `expirar_orcamentos_vencidos()` | 1 (o orcamento vencido vira `expired` e ganha historico `expired`) |
| T20 leitura depois da resposta | token vencido segue `NULL`; token respondido devolve `responded` e `response_notes=preco alto` |
| Regra do fuso | `2027-01-02 00:00 UTC` = `2027-01-01 21:00` em Sao Paulo: dia SP = `2027-01-01`, dia UTC = `2027-01-02`; validade do dia SP aceita |

- Estado final no banco de teste: ORC-0001 `approved`; ORC-0002 `rejected`; ORC-0003 `expired`;
  ORC-0004 `approved` (assinado, HMAC); ORC-0005 `approved` (validade de hoje).

## O que NAO foi provado

- A ligacao completa ponta a ponta (pagina no navegador -> edge `quote-approval` -> banco) nao
  foi provada localmente (funcao de borda nao roda neste ambiente): so as funcoes do banco foram
  exercitadas como `anon` e como `service_role`.
- A rota em producao nao foi aberta nesta medicao.
