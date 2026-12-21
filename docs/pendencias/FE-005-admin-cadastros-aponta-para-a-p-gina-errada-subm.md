# FE-005 — `/admin/cadastros` aponta para a página errada; submenu e "novo produto" quebrados

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: a gestão de fornecedores, de técnicas de gravação e a edição de produto ficam fora de alcance para o admin.

## Estado real conferido

RESOLVIDO. Ver "Estado final" — medido em 01/12/2026 e reconferido em 18/12/2026.

## O que falta (auditoria)

Nada. `AdminCadastrosPage` e `AdminProductFormPage` estao roteadas e o menu aponta para elas — ver
"Estado final".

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


- **RESOLVIDO no codigo (medido em 01/12/2026).** A rota existe e aponta para a pagina certa:
  `src/routes/config/admin.ts:22-23` registra `/admin/cadastros` com
  `lazyWithRetry(() => import('@/pages/admin/AdminCadastrosPage'))`, e
  `src/lib/rbac/route-matrix.ts:79` tem a entrada com `guard: "AdminRoute"`, `role: "admin"` e
  `mfaAal2: true`.
- O submenu tambem funciona: `src/components/layout/SidebarReorganized.tsx:266-271` aponta para
  `/admin/cadastros?tab=products|suppliers|personalizacao`, e
  `src/pages/admin/AdminCadastrosPage.tsx:32-37` le `searchParams.get("tab")`, valida contra
  `VALID_TABS` e sincroniza a aba ativa de volta na URL.
- **Correcao de 18/12/2026:** o "unico residuo" registrado em 01/12 — "nao existe rota dedicada de
  edicao de produto (`AdminProductFormPage` nao existe no repositorio)" — **nao e mais verdade**, e
  o item fica sem residuo nenhum:
  - `src/pages/admin/AdminProductFormPage.tsx` existe (22.969 bytes) e vem da #805, endurecida pela #909.
  - `src/routes/config/admin.ts:33-35` registra `/admin/cadastros/produtos/:id` apontando para ela.
  - O botao "Editar" de cada linha da lista leva ate la: `src/components/admin/ProductsManager.tsx:73-75`
    (o `Link` monta `/admin/cadastros/produtos/` + `product.id`).
  - A questao do catalogo somente leitura segue valendo, mas ja esta **declarada na tela** em vez de
    virar 403 silencioso (PLC-47, resolvido em 18/12/2026) — nao e lacuna de roteamento.
