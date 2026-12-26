# DB-18 — Templates de mockup, mídia de componente e buckets de arte planejados

**Status:** PRONTO
**Prioridade:** P3
**Camada:** banco + frontend

## Auditoria original

"a reutilização de templates de mockup, planejada, não existe; o designer refaz a
arte do zero". Ação: "decidir sobre a biblioteca de templates de mockup e remover
os objetos órfãos".

## Os três objetos: nenhum é órfão

### `mockup_templates`

Criada em `20260416195918_*:2` com RLS e índices por usuário e produto (`:19-22`).
Está ligada à UI:

- leitura/escrita: `src/hooks/useMockupTemplates.ts:72` (select), `:88`
  (insert), `:98` (delete), `:104` (registerUse — registra cada aplicação do
  template);
- montagem: `MockupTemplateMenu.tsx:55` e `MockupTemplatesMenu.tsx:151`, este
  último dentro do gerador de mockup (ver DOC-18/ADM-50).

Ou seja, a reutilização **existe**: o designer salva o posicionamento e aplica
depois, com contagem de uso.

### `component_media` (mídia do componente de kit)

Teve uma orfandade real, já corrigida em `20261209160000_component_media_capa_unica_e_indices.sql`.
O diagnóstico está no cabeçalho da migration: a tela chamava a tabela
**inexistente** `kit_component_media` via external-db-bridge, então a tabela e o
bucket privado `component-media` ficavam com 0 linhas e 0 objetos.

O que a migration fez: índice único parcial de capa, capa só de imagem, url não
vazia, índice de listagem, `updated_at` automático, grants explícitos e a RPC
`set_component_media_cover`, que troca a capa de forma atômica sob RLS do
chamador (SECURITY INVOKER) — sem deixar duas capas nem componente sem capa.

Cadeia de uso hoje, conferida de ponta a ponta:

`ProductFormStepContent.tsx:150` → `ProductKitComponentsSection.tsx:127` →
`ComponentMediaManager` → `api.ts:130,158,175,184` → `component_media`.

### Buckets de arte

`art_file_attachments` está em uso: policy de escopo por orçamento em
`20261212270000_guardas_c44_c50_policies.sql:38-48` e herança de arte aprovada na
recompra em `20261223235500_sic080_*:43,65,103`. É a tabela que o upload do
mockup grava (o vínculo com `mockup_id` foi corrigido em DOC-18).

## Objetos órfãos a remover

Nenhum. Os três estão em uso; a órfã de `component_media` já foi fechada pela
migration de 09/12/2026.

## Verificação

Leitura de código com evidência de arquivo:linha em cada elo da cadeia, de
`ProductFormStepContent.tsx` até a tabela. Teste do módulo de mockup: 24 testes
passando (`tests/components/mockup`).
NÃO VERIFICADO: contagem de linhas atual em produção (sem credencial nesta
sessão).
