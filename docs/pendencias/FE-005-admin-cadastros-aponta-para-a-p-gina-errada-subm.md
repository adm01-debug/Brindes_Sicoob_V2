# FE-005 — `/admin/cadastros` aponta para a página errada; submenu e "novo produto" quebrados

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: ORFA | Prioridade: P1 | Esforco: P
- Impacto no negocio: a gestão de fornecedores, de técnicas de gravação e a edição de produto ficam fora de alcance para o admin.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

rotear `AdminCadastrosPage` e `AdminProductFormPage`, ou ajustar o menu.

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
- Unico residuo: nao existe rota dedicada de edicao de produto (`AdminProductFormPage` nao existe
  no repositorio). Isso nao e lacuna de roteamento e sim consequencia do catalogo mestre ser
  somente leitura (ADM-02 / EDG-05 / PLC-47): uma tela de edicao nao teria onde gravar. Fica
  amarrado a decisao daqueles itens, nao a este.
