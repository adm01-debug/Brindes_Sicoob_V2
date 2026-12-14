# DB-12 — Evidência de aprovação pública: verificação e rotação de chave sem uso

- Origem: Orçamentos (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: em contestação de aceite, a equipe não tem botão para provar que a aprovação é íntegra.

## Estado real conferido

MEDIDO EM PRODUÇÃO (14/12/2026), antes desta entrega:

- `quote_approval_evidence_keys` tinha 1 chave ativa (`quote_approval_evidence_hmac`), ativada em 2026-09-23 — 84 dias sem troca.
- `rotate_quote_approval_evidence_key(text)` existia com EXECUTE só para `service_role` e **sem nenhum chamador** no código.
- Não existia tela, cron, nem registro de quem/quando rotacionou.

## O que foi entregue

- `supabase/migrations/20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`:
  - `quote_approval_evidence_key_rotations` (RLS deny-all, SELECT só `service_role`) como rastro da rotação;
  - `rotate_quote_approval_evidence_key(text, text)`: a versão de 1 argumento é removida, então não sobra rotação sem auditoria. `p_origem` DEFAULT `'manual'`; manual exige `is_admin(auth.uid())`, cron só como `postgres`/`service_role`/`supabase_admin`;
  - `verificar_evidencia_aprovacao()` — admin-only: idade da chave, segredo existente e com 32+ caracteres, aceites assinados e último uso;
  - `checar_rotacao_chave_evidencia()` + cron `quote-approval-evidence-key-rotation` (05:15): com 180 dias de idade ativa a próxima versão pronta no Vault (`quote_approval_evidence_hmac_vN`); sem versão pronta só registra `WARNING` — não inventa segredo dentro do banco.
- Tela `/admin/evidencia-aceite` (`src/pages/admin/AdminEvidenciaAprovacaoPage.tsx`) com estados de carregando/erro/vazio, cartão da chave ativa, uso recente e formulário de rotação.
- Hook `src/hooks/useQuoteEvidence.ts` (queries + mutation com invalidação).
- Rota em `src/routes/config/admin.ts`, item no menu lateral (`SidebarReorganized`) e entrada na matriz RBAC (`src/lib/rbac/route-matrix.ts`, guard `AdminRoute`, `mfaAal2`).

## Camadas afetadas

- Banco (migration), RPC, cron `pg_cron`, tela admin, menu, RBAC, docs.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md` — a chave HMAC assina a resposta de aprovação pública do orçamento; sem chave ativa, aceite público fica bloqueado.

## Raio de impacto

- Somente admin (`is_admin` + AAL2) rotaciona; `service_role`/cron também, sempre com registro. Nenhum caminho de rotação sem rastro.

## Dependencias

- Vault (`vault.decrypted_secrets`) para o segredo; `pg_cron` para a rotina diária (a migration só agenda se a extensão existir).

## Criterio de aceite

- ✅ Tela acessível em `/admin/evidencia-aceite` mostrando chave ativa, idade, uso e erro quando não há chave.
- ✅ Rotação registra autor, origem e momento em `quote_approval_evidence_key_rotations`.
- ✅ Cron diário verifica idade e só troca com versão pronta no Vault.
- ✅ `tests/migrations/db12-rotacao-chave-evidencia.test.ts` (14 casos) cobre DDL, grants e assinatura.

## Estado final

- IMPLEMENTADO no código; a migration precisa ser aplicada em produção pela PR desta entrega (regra 8: migration vai por PR).
