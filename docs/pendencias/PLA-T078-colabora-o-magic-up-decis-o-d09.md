# PLA-T078 — Colaboração Magic Up (decisão D09)

- Origem: Fase 8 — Arte, documentos e integrações (Plano de encerramento (100 etapas))
- Status auditoria: NAO_INICIADA | Prioridade: P3 | Esforco: M
- Impacto no negocio: funcionalidade prometida sem tela; tabelas sem uso ocupam superfície de ataque.

## Estado real conferido

JA IMPLEMENTADO — a auditoria estava errada. Conferido elo por elo antes de construir qualquer coisa.

- Banco: `magic_up_comments`, `magic_up_reactions` e `magic_up_public_shares`
  (migration `20260420185009_*`), com FK para `magic_up_generations`, UNIQUE em
  reação e RLS por dono (`auth.uid() = user_id`).
- Comentários e reações do dono: `src/hooks/useMagicUpFeedback.ts` (lê e insere),
  consumido por `src/components/magic-up/MagicUpFeedbackPanel.tsx:297`.
- Link público: `src/components/magic-up/MagicUpShareButton.tsx` (montado em
  `src/pages/magic-up/MagicUpResultPanel.tsx:239`) → `MagicUpShareDialog.tsx` →
  `src/hooks/useMagicUpCollaboration.ts` (`useGenerationShares`) →
  `src/services/magic-up/magicUpCollaborationService.ts`
  (`createPublicShare`/`revokePublicShare`/`listActiveShares`).
- Página pública: rota `/magic-up-publico/:token` em `src/routes/config/public.ts:69`,
  componente `src/pages/MagicUpPublicSharePage.tsx`, e entrada `public` na matriz
  de RBAC (`src/lib/rbac/route-matrix.ts:56`).
- Leitura do anônimo: edge function `magic-up-public-share` (262 linhas) com
  ações `view`/`react`/`comment`, validando token, `status === 'active'` e
  `expires_at` antes de devolver qualquer coisa. A RLS das tabelas continua
  fechada para anônimo — o acesso público passa só pela function, que é o padrão
  correto.

## O que foi entregue

Nada de código: nenhuma lacuna real. A ficha era trabalho de auditoria registrado
como "NAO IMPLEMENTADO" sem que os três elos tivessem sido grepados juntos.

## Criterio de aceite

- Comentário publicado pelo dono aparece no painel de retorno. OK (hook).
- Link público gerado, copiado, revogável e com prazo. OK (dialog + service).
- Cliente abre o link sem login e vê a imagem; se `allow_comments`, comenta e
  reage; link revogado/expirado nega. OK (edge function, linhas 112-116).
- **NÃO VERIFICADO** em execução real: sem credencial Supabase e sem sessão
  autenticada nesta sessão, os caminhos acima foram provados por leitura de
  código, não por request.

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

- PRONTO (ja existia; auditoria corrigida)
