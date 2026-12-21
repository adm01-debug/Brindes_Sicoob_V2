# ADM-01 — Gestão de catálogo admin (produtos, fornecedores, gravação) desligada do menu

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: o admin clica em "Fornecedores" ou "Gravação" e cai num formulário de produto; não há lista, edição nem exclusão de produtos, fornecedores ou técnicas.

## Estado real conferido

RESOLVIDO. Ver "Estado final" — remedido arquivo por arquivo em 18/12/2026. A leitura anterior
("PARCIAL em main e877d0c58 ... NAO ha rota de edicao /admin/cadastros/produto/:id, 0 ocorrencias de
AdminProductFormPage em src/") venceu: a pagina e a rota de edicao existem desde a #805/#909.

## O que falta (auditoria)

Nada. A rota de edicao foi registrada e o formulario simples teve seu destino decidido — ver "Estado
final". O que o texto antigo chamava de "salvamento esbarra no ADM-02" virou aviso explicito na tela
(PLC-47), em vez de 403 silencioso.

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

- **RESOLVIDO (medido em 18/12/2026).** O residuo registrado antes — "NAO ha rota de edicao
  /admin/cadastros/produto/:id (0 ocorrencias de AdminProductFormPage em src/)" — **nao e mais
  verdade**. Medido arquivo por arquivo:

| peca | onde | estado |
| --- | --- | --- |
| rota da pagina de cadastros | `src/routes/config/admin.ts:25-27` | existe |
| rota de **edicao** de produto | `src/routes/config/admin.ts:33-35` → `AdminProductFormPage` | existe |
| rota de produto novo | `src/routes/config/admin.ts:29-31` → `ProductRegistrationPage` | existe |
| botao "Editar" na lista | `src/components/admin/ProductsManager.tsx:73-75` | leva a rota de edicao |
| aba Produtos | `AdminCadastrosPage.tsx:97-101` → `ProductsManager` | lista paginada do catalogo mestre |
| aba Fornecedores | `AdminCadastrosPage.tsx:103-107` → `<SuppliersManager readOnly />` | lista, somente leitura |
| aba Personalizacao | `AdminCadastrosPage.tsx:109-113` → `EngravingRegistrationContent` | 6 sub-abas (tecnicas, precos, grupos, regras, por produto, cadastro) |
| aba Ramos/Segmentos | `AdminCadastrosPage.tsx:115-119` → `RamosSegmentosManager` | CRUD completo (banco local) |

- **Por que "nao ha edicao nem exclusao" de produto e fornecedor nao e lacuna desta ficha:** o catalogo
  mestre e somente leitura por decisao de arquitetura (`PERMISSIONS.products = ['select']` em
  `supabase/functions/_shared/external-db-config.ts:139-143`, e `suppliers` pertence a `PRODUCT_TABLES`
  em `:19-22`). Produto e fornecedor nascem no Promo Gifts V4 e chegam aqui por sincronizacao. A aba de
  fornecedores ja passa `readOnly`, entao nao oferece botao que daria 403; a de produtos declara o mesmo
  desde a PLC-47 (18/12/2026). Tecnicas, grupos e ramos — que vivem no banco local — tem CRUD de verdade.
