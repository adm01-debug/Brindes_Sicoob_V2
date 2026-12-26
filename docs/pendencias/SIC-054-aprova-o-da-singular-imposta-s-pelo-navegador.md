# SIC-054 — Aprovação da Singular imposta só pelo navegador

- Origem: 6. Orçamento e versionamento (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: P
- Impacto no negocio: um PA consegue comprar sem o aval da Singular.

## Estado real conferido

Reconferido em 18/12/2026 contra produção (`cfmzkthhgliqelozlmwu`, leitura). **As duas metades que esta
ficha pedia já estavam feitas** — a ficha é que estava desatualizada:

- **UI — feita.** `src/components/quotes/QuoteSingularApprovalActions.tsx:107,109` já libera
  `comprador_singular`: `const { isGestorCompras, isCompradorSingular, isDev } = useAuth();` e
  `if (!(isGestorCompras || isCompradorSingular || isDev) || status !== "pending_singular_approval") return null;`.
  O texto antigo desta ficha ("restringe a isGestorCompras||isDev") não vale mais.
- **RPC — feita por outro agente.** `supabase/migrations/20261218150000_sic054_aprovacao_singular_servidor.sql`
  (mergeada pela #1068, na allowlist, aplicada em produção — corpo da função byte a byte igual ao do repo,
  md5 `f4cb835f8c16521d6dfca50963d13d46`, 3207 bytes). Ela põe o gate em `assert_quote_transition`, por onde
  passa todo caminho de status (`bulk_update_quote_status_atomic_core_20261013` chama `assert_quote_transition`
  antes de escrever): orçamento de PA **não vai para `pending` nem `sent`** sem a decisão da Singular, e o
  `pa_id`/`singular_id` passou a ser herdado do perfil do vendedor no INSERT
  (`trg_quote_inherit_seller_scope`).
- A âncora que esta ficha citava (`approve_quote_with_pdf_atomic`, l.675-688) **está obsoleta**: em produção a
  função tem 1016 caracteres, é só um wrapper de contexto e não cita `can_manage_quote_scope`. Quem valida é
  `approve_quote_with_pdf_atomic_core_20261013`, e ela exige `status IN ('pending','sent')` — ou seja, depois do
  gate acima, um orçamento de PA só chega lá vindo de `approved_singular`.
- `guard_quote_governance_write` (trigger) recusa qualquer mudança de status vinda direto do navegador: só passa
  com `app.quote_governance_write='true'`, que apenas as RPCs SECURITY DEFINER setam.

### Resíduo encontrado e corrigido em 18/12/2026

O ramo que concede a decisão da Singular aceitava `v_is_manager`, e `can_manage_quote_scope` (definição em
produção) autoriza `manager`/`supervisor` cujo perfil aponta para o **mesmo `pa_id` do orçamento**
(ramo `q.pa_id = (SELECT p.pa_id FROM profiles ...)`). Resultado: a gerência do próprio PA assinava o aval da
Singular — o dano desta ficha, agora no nível de papel em vez do navegador.

Medido em Postgres descartável (16.15), com os stubs e os 10 cenários de
`scripts/qa/simular-aval-singular-fora-do-pa.sql`:

| # | Cenário | Função da `main` | Com `20261219030000` |
|---|---|---|---|
| 1 | supervisor do próprio PA concede `approved_singular` | **permitido** | recusado |
| 2 | supervisor do próprio PA rejeita pela Singular | **permitido** | recusado |
| 3 | admin do próprio PA concede `approved_singular` | **permitido** | recusado |
| 4 | supervisor da Singular, fora do PA, concede | permitido | permitido |
| 5 | `comprador_singular` concede | permitido | permitido |
| 6 | `dev` lotado no PA concede (break-glass) | permitido | permitido |
| 7 | orçamento sem PA: supervisor concede | permitido | permitido |
| 8 | vendedor do PA tenta `pending` | recusado | recusado |
| 9 | vendedor do PA tenta `sent` | recusado | recusado |
| 10 | ator sem vínculo nenhum | recusado | recusado |

Correção: `supabase/migrations/20261219030000_sic054_aval_da_singular_fora_do_proprio_pa.sql` — três inserções
na função, nada mais muda. Catraca de CI (sem banco):
`tests/migrations/assert-quote-transition-aval-fora-do-pa.test.ts`.

## O que falta (auditoria)

1. **Auto-aprovação do próprio vendedor** (achado novo, **não corrigido** aqui). Medido no mesmo Postgres
   descartável: um vendedor que também tem o papel `comprador_singular` da Singular do orçamento envia o
   próprio orçamento para `pending_singular_approval` e, em seguida, concede o `approved_singular` dele mesmo —
   `assert_quote_transition` não tem checagem de identidade nesse ramo. Em pedido isso é barrado por
   `sicoob_actor_can_approve` (`NOT policy.forbid_self_approval OR o.created_by IS DISTINCT FROM p_actor_id`);
   em orçamento não há equivalente. Decidir se o orçamento passa a seguir a mesma política
   (`get_sicoob_order_approval_policy`) é escolha de negócio: é dono.
2. A tabela `quotes` está **vazia em produção** (0 linhas, medido em 18/12/2026) — o fluxo ainda não rodou com
   dado real, então nada precisa ser corrigido retroativamente.

## Camadas afetadas

- Banco: `assert_quote_transition`, `can_manage_quote_scope` (leitura), `bulk_update_quote_status_atomic`.
- Front: `src/components/quotes/QuoteSingularApprovalActions.tsx` (já pronto).

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Hierarquia: `admin` e `manager` são aliases legados de `supervisor` (`src/lib/roles.ts:32-36`) — por isso
  nenhum dos dois é break-glass da recusa nova; só `dev`.

## Raio de impacto

- Quem decide pela Singular num orçamento de PA. Continuam podendo decidir: `comprador_singular` e
  `gestor_compras` da Singular, `manager`/`supervisor` de fora do PA, `admin` de fora do PA e `dev`.

## Dependencias

- Nenhuma. A migration depende apenas de `20261218150000` já estar aplicada (está).

## Criterio de aceite

- Os 10 cenários de `scripts/qa/simular-aval-singular-fora-do-pa.sql` passando em Postgres descartável.
- `tests/migrations/assert-quote-transition-aval-fora-do-pa.test.ts` verde.

## Estado final

- PARCIAL — gate de status pronto, obrigatoriedade da Singular pronta e o aval do próprio PA recusado.
  Resta só a auto-aprovação do próprio vendedor (item 1 acima), que é decisão do dono.

## Fechamento do item 1 (2026-12-27)

**A auto-aprovação do próprio vendedor foi corrigida e provada em Postgres real.**

Migration `supabase/migrations/20261227090000_sic054_vendedor_nao_aprova_o_proprio_orcamento.sql`:
`assert_quote_transition` passou a recusar o aval da Singular quando `p_quote.seller_id = p_actor_id`,
aplicando a orçamento a mesma regra que `sicoob_actor_can_approve` já aplicava a pedido
(`NOT policy.forbid_self_approval OR o.created_by IS DISTINCT FROM p_actor_id`). A proteção anterior
(20261219030000) barrava só quem estava lotado no próprio PA — o vendedor com papel de
`comprador_singular` passava por fora.

**Medido em `pg-descartavel` (PostgreSQL real, schema de `quotes` extraído do baseline, banco novo por caso):**

| Cenário | Esperado | Real |
| --- | --- | --- |
| vendedor aprova o próprio orçamento | barrar | `RECUSOU: O aval da Singular não pode ser dado pelo vendedor que criou o orçamento.` |
| outro comprador da mesma Singular aprova | passar | `PERMITIU` |
| vendedor rejeita o próprio orçamento | barrar | `RECUSOU` (mesma mensagem) |
| comprador em status comum do orçamento | barrar | `RECUSOU: A transição de status não é permitida…` |

**Prova negativa:** aplicando a função **anterior** (sem o bloco novo) ao mesmo banco, o cenário 1 responde
`PERMITIU` — confirma que o buraco existia e que a migration é o que o fecha. Bancos descartáveis apagados.

**NÃO VERIFICADO:** a migration não está aplicada em produção — entra pela PR #1235 (regra 8, decisão do dono).
