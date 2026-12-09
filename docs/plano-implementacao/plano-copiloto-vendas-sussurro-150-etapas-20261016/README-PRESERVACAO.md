# Copiloto de vendas "Sussurro" — plano preservado, não executado

Este diretório é **arquivo**, não funcionalidade. Ele existe para que as quatro branches
que o continham possam ser apagadas sem perder nada.

## O que é

Plano de 150 etapas para um copiloto de vendas em tempo real, escrito em 16/10/2026, com o
material de compliance (LGPD e políticas de WhatsApp), o "cérebro de vendas" (banco de
perguntas, biblioteca de objeções, método COOPERA) e a baseline de medição.

O próprio plano declara, na linha 3 de `plano.md`: *"Este documento é só o plano: nenhuma
etapa foi executada"*.

## Por que não foi implementado

A auditoria de 18/11/2026 concluiu `faz_sentido = false`, e a razão é de produto, não de
código: **não existe produtor do dado**. O copiloto precisa de mensagens entrando em tempo
real (webhook de WhatsApp no padrão de `supabase/functions/webhook-inbound`, gravando
conversas e mensagens), e esse produtor nunca foi construído. Sem ele, o motor analisaria
o vazio.

Nenhuma linha daqui está ligada ao sistema: não há rota, hook em uso, edge publicada nem
tabela criada. Implementar exige decisão do dono sobre a integração de mensageria.

## Decisão pendente: qual é a fonte das conversas

O gargalo não é o motor: é escolher de onde as mensagens do cliente entram. O canal de entrada
já existe e já está publicado — `webhook-inbound` (allowlist de `deploy-sicoob-functions.yml:64`)
valida HMAC, aplica teto por IP e grava o evento em `public.inbound_webhook_events`. O que falta
é o transformador evento → `copilot_messages` e a escolha de quem envia o webhook.

| opção | o que exige | esforço |
|---|---|---|
| A. WhatsApp por provedor (Evolution API ou outro) | endpoint em `inbound_webhook_endpoints` com slug próprio, HMAC do provedor e transformador que resolve telefone → cliente e grava `copilot_conversations`/`copilot_messages` | 1 edge nova + 1 migration de ligação; sem UI nova |
| B. Conversas digitadas pelo vendedor no painel | CRUD de conversa/mensagem no front sobre as mesmas tabelas; dispensa provedor e HMAC | 1 tela + 1 migration |
| C. E-mail/inbox | provedor de e-mail com webhook e parser de thread | maior, depende de provedor |
| D. Manter parado | nada muda; o motor continua preservado sem custo | zero |

Enquanto a escolha não existir, nenhuma das três edges (`copilot-analyze`, `copilot-suggest`,
`copilot-quote-context`) pode ser publicada: todas exigem `conversation_id` de uma conversa que
ninguém cria, então seriam endpoints que só devolvem erro. O bloqueio de publicação é
intencional, não esquecimento.

## O que está preservado aqui

| caminho | origem | o que é |
|---|---|---|
| `plano.md`, `etapas.csv` | PR #114 | o plano de 150 etapas e a lista de etapas |
| `compliance/e021…e030` | PR #117 | 10 documentos de LGPD, consentimento, retenção, DPA, opt-out, auditoria e segurança |
| `cerebro-vendas/`, `e003-baseline/` | PR #118 | banco de perguntas, biblioteca de objeções, método COOPERA, baseline e queries |
| `motor-nao-executado/` | PR #116 | ~760 linhas de motor: hook do front, 3 edge functions e o SQL das tabelas |

O motor fica em `motor-nao-executado/` de propósito, fora de `src/` e de
`supabase/{functions,migrations}/`: ali ele não vira código morto, não entra no `tsc`, no
ESLint nem no `deno check`, e o `.sql` não é visto pelo aplicador de migrations nem pelo
verificador de imutabilidade. O arquivo SQL termina em `.sql.txt` pelo mesmo motivo.

## Verdict update 09/12/2026 — the engine already exists in production (Zapp)

The owner asked whether Singu already does something like this. I checked, and the
answer that changes the decision is: **neither Singu nor Sicoob should build this
engine — Zapp already runs it in production, on the same WhatsApp instance.**

Evidence measured directly in the databases on 09/12/2026 (read-only):

| system | project | what exists | measured state |
|---|---|---|---|
| **Zapp** (`Zapp_Web_V2`, project `tnnnlkbymytvtqngbbqh`) | live WhatsApp inbox | `ai-suggest-reply`, `useObjectionHandler` (8 objection types), `usePriceAnchoring`, `useLeadThermometer`, `useLossRiskDetector`, `useCopilotFeedback` — all with screens (`CopilotPanel`, `RadarPhase8Panel`) | 88,307 messages (9,149 in the last 7 days); 37,455 `copilot_insights` (17,528 in 7 days); 1,226 AI copilot calls in 7 days; **0 seller feedback** |
| **Singu** (`Singu_V2`, project `pgxfvjmuubtbowutlide`) | WhatsApp → Bitrix connector `evolution_whatsapp`, instance `wpp2` | `zapp_history` schema with `messages.objections`, view `v_objecoes_recorrentes`, RPCs `phone_to_contact` / `extract_*`, 23k `contacts` | **empty pipeline**: 0 messages, 0 objections, 0 conversations; 5 zapp crons disabled (`zapp-embed-pending-messages`, `zapp-generate-daily-summaries`, `zapp-process-pending-media`, `zapp-curate-training-dataset`, `zapp-cleanup-expired-media`); only `singu-edge-zapp-messages-sync` is active |
| **Sicoob** (this repo) | cooperado quotation system | the Sussurro plan and engine preserved here | no producer of conversations |

### What this means

1. **The question this README called "the pending decision" is answered for Sicoob:**
   it does not build the engine. `motor-nao-executado/` stays archive, and the
   value to Sicoob is to **consume** the analysis Zapp already produces while the
   seller builds a quotation, instead of duplicating it.
2. **The real gap is not the engine, it is adoption and plumbing:**
   - Zapp generates suggestions but records **0 feedback** in 37k analyses — nobody
     measures whether the seller uses them;
   - Sicoob has no contract with Zapp for copilot data — that contract is what has
     to be designed (read-only, scoped, same pattern as the Singu mirror);
   - Singu has a WhatsApp connector **wired but empty** with 5 routines off — either
     fix it or retire it, because a live-but-empty channel misleads whoever looks later.
3. **Nothing was deleted.** The engine, the compliance set, the brain and the baseline
   remain in this directory. Option D ("keep it parked") is now the correct state for
   *this* copy: its function was taken over by a system that already runs.

### Revised options

| option | status after this verdict |
|---|---|
| A. WhatsApp producer inside Sicoob | **discarded** — Zapp already receives the same WhatsApp instance (`wpp2`) and is the producer |
| B. Seller types conversations in Sicoob | only useful as a fallback for phone/in-person sale, and only if Zapp cannot be the source |
| C. E-mail | discarded for the same reason as A |
| D. Keep parked here, consume from Zapp | **current correct state of this copy** |

## Para retomar

1. decidir a integração de mensageria (quem entrega a mensagem do cliente ao sistema);
2. aplicar `motor-nao-executado/20261016154200_copilot_engine_tables.sql.txt` pelo fluxo de
   `docs/agentes/banco.md` — arquivo novo em `supabase/migrations/`, PR, allowlist, dispatch;
3. mover as três edge functions para `supabase/functions/`, declará-las em
   `edge-authz-manifest.ts` e pôr na allowlist de publicação;
4. ligar `useCopilotQuote.ts` a uma tela.

Enquanto 1 não acontecer, nada disso deve ser mesclado: seriam quatro peças sem consumidor.

Registro completo do veredito: o ledger de recuperação, em `docs/RECUPERACAO/`, que entra
pela PR #315. Enquanto ela não for mesclada, o veredito e a origem de cada arquivo deste
diretório estão na tabela da seção "O que está preservado aqui", acima, e no corpo da PR que
trouxe este diretório — não há link para arquivo que ainda não existe na `main`.
