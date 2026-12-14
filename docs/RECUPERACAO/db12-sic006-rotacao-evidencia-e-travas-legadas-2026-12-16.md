# DB-12 e SIC-006 — rotação da chave de evidência e travas das tabelas legadas

Data: 2026-12-16 · migration `20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`

## DB-12 — evidência de aceite pública

O que existia antes desta migration, medido no banco de produção:

| Objeto | Estado |
| --- | --- |
| `quote_approval_evidence_keys` | 1 linha ativa (`quote_approval_evidence_hmac`), ativada em 2026-09-23 |
| `verify_quote_approval_signature(uuid)` | existe, SECURITY DEFINER, EXECUTE só service_role |
| `rotate_quote_approval_evidence_key(text)` | existe, SECURITY DEFINER, EXECUTE só service_role — **sem chamador em nenhum lugar do código** |
| Tela ou cron de rotação | não existia |
| Rastro de quem/quando rotacionou | não existia |

A chave ficou 84 dias sem qualquer procedimento de troca, e não havia como a equipe
provar que a aprovação é íntegra em uma contestação.

O que esta migration entrega:

- `quote_approval_evidence_key_rotations` — id da chave, nome do segredo no Vault, autor
  (`rotated_by`), momento e origem (`manual`/`cron`). RLS deny-all, `SELECT` só service_role.
- `rotate_quote_approval_evidence_key(text, text)` — a versão de 1 argumento é removida,
  então não sobra caminho de rotação sem auditoria. `p_origem` tem DEFAULT `'manual'`, o que
  mantém válidas as chamadas existentes. Manual exige `is_admin(auth.uid())`; cron só roda
  como `postgres`/`service_role`/`supabase_admin`.
- `verificar_evidencia_aprovacao()` — admin-only, devolve idade da chave, se o segredo existe
  e tem 32+ caracteres, quantos aceites foram assinados e quando foi o último.
- `checar_rotacao_chave_evidencia()` — cron diário `quote-approval-evidence-key-rotation`
  às 05:15. Com 180 dias de idade, ativa a próxima versão pronta no Vault
  (`quote_approval_evidence_hmac_vN`, segredo ≥32). Sem versão pronta, registra `WARNING` e
  não inventa segredo dentro do banco.

Tela: `/admin/evidencia-aceite` (`AdminEvidenciaAprovacaoPage` + `useQuoteEvidence`), no menu
lateral logo abaixo de Estrutura SICOOB. Mostra a chave ativa, o uso, e um formulário para
ativar uma versão já criada no Vault.

Uso recente é contado por `signature_key_id IS NOT NULL`, com data em
`COALESCE(signed_at, responded_at)` — `quote_approval_tokens` não tem `client_response_at`.

## SIC-006 — hierarquia legada

`singulares`, `pa_singularidades` e `pontos_atendimento` existem, têm **0 linhas**, nenhum
leitor no código, mas `authenticated` ainda podia INSERT/UPDATE/DELETE — a policy
`"Admins can manage singulares"` era `ALL` para `authenticated`. Risco real: cadastrar a PA
na tabela errada.

O modelo vivo é `cooperativas` + `postos_atendimento`, e a RPC
`reconciliar_estrutura_legada()` compara os dois lados sem escrever nada.

Esta migration revoga INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER de `authenticated` nas
três tabelas e cria três policies restritivas (`legado_somente_leitura`, `legado_sem_update`,
`legado_sem_delete`) com `USING`/`WITH CHECK (false)`. Escrita só por `service_role`
(BYPASSRLS). A leitura reconciliada e o comentário LEGADO continuam intactos.

O `DROP TABLE` continua pendente de decisão do dono — não é feito aqui.

## Verificação

- Migration executada dentro de `BEGIN … ROLLBACK` na base de produção: sem erro; as três
  funções aparecem com a assinatura esperada, o job `quote-approval-evidence-key-rotation` é
  criado e as três policies existem depois do DDL, e o `ROLLBACK` devolve os 7 objetos
  anteriores intactos.
- `tests/migrations/db12-rotacao-chave-evidencia.test.ts` — 14 asserções sobre o contrato do SQL.
- `npx tsc --noEmit` exit 0; `vitest run tests/rls tests/routes tests/contract tests/contracts tests/scripts`
  → 806 passando.
- Hash da migration registrado na allowlist (`--verify-files` exit 0).

Não aplicado em produção: é DDL, entra pela PR com liberação do dono.
