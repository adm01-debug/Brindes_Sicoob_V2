# ADM-11 — Rotas administrativas sem ponto de entrada

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: ferramentas prontas (consumo de IA, limites de desconto, templates de kit, vídeos por variante) ficam invisíveis.

## Estado real conferido

Consumo de IA, Limites de desconto, Templates de kit, Metricas de templates e Videos por variante ja estao no menu (SidebarReorganized.tsx:294,342,379-381), cada um apontando para a rota correta.

## O que falta (auditoria)

`/admin/validade-precos` (PriceFreshnessSettings, dev.ts:79-81) continua sem ponto de entrada no menu; revisar se o guard (hoje DevRoute) e o correto para essa tela.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Itens de menu adicionados em SidebarReorganized.tsx: 'Vídeos por variante' (294, `/admin/video-variantes`), 'Consumo de IA' (342, `/admin/consumo-ia`), 'Limites de desconto' (379, `/admin/limites-desconto`), 'Templates de kit' (380) e 'Métricas de templates' (381). Porem `/admin/validade-precos` (dev.ts:79-81, PriceFreshnessSettings) continua sem nenhuma entrada de menu (grep por 'validade-precos' no Sidebar nao retorna nada) — o alinhamento do guard tambem nao foi confirmado.

## Remedição 2026-12-17 (verificação própria)

Rotas registradas; falta um item de menu.

- `/admin/validade-precos` existe em `src/routes/config/dev.ts:76`;
- o menu tem os grupos `Seguranca` (`SidebarReorganized.tsx:360`) e `Governanca de acesso` (`:455-477`, com `migracao-papeis` e `chaves`), mas **nao tem item para `/admin/validade-precos`** — a tela so e alcancavel por URL direta.
A correcao depende de `src/components/layout/SidebarReorganized.tsx`, que e tocado pela PR #986 (DB-12) ainda aberta; editar agora geraria conflito com trabalho de outro fluxo.

Medicao contra `origin/main` (88742ea9c) nesta data.

## Revisao de 23/12/2026 — duas rotas sem porta de entrada

O gate estava vermelho e a causa era real: `/admin/catalogo-cooperativa` (`src/routes/config/admin.ts:90`) e
`/admin/lixeira` (`:46`) existiam com tela completa, mas nenhuma tela abria a outra. Corrigido:

- `Catálogo por cooperativa` entrou no grupo **Estrutura SICOOB** do menu (`SidebarReorganized.tsx:364`).
- `Lixeira` entrou no grupo **Cadastros** (`SidebarReorganized.tsx:346`) — e onde o ADR 0008 guarda o
  soft-delete de orcamentos, com `listar_orcamentos_excluidos` / `restaurar_orcamento_excluido`
  (`src/lib/rbac/route-matrix.ts:168`).

Verificacao: `npx vitest run tests/components/layout/SidebarReorganized.admin-routes.test.ts tests/routes/app-router-parity.test.tsx`
-> **8 testes, 8 passaram** (antes: 1 falhava com `["/admin/catalogo-cooperativa", "/admin/lixeira"]`).
`tsc --noEmit` -> 0 erros.

## Fechamento (2026-12-26)

**Os dois problemas da ficha estão resolvidos no código:**

1. **Entrada no menu** — `src/components/layout/SidebarReorganized.tsx:349`:
   `{ icon: DollarSign, label: 'Validade de preços', href: '/admin/validade-precos' }`, dentro do bloco
   `adminOnly`.
2. **Guard incompatível** — a rota saiu de `dev.ts` (montado sob `DevRoute`) para
   `src/routes/config/admin.ts:122`. O comentário em `admin.ts:118-121` registra a causa:
   "`product_price_freshness_overrides` exigem `is_admin` (admin/dev/supervisor). Em `devRoutes` ela
   ficava sob DevRoute e o supervisor recebia acesso negado por um link que o menu mostrava."

**O que faltava:** teste. Criado `tests/components/layout/adm11-validade-de-precos.test.tsx` → **3/3**.
Prova negativa: removendo a linha do menu, **1 falha**. Restaurado → 3/3.
