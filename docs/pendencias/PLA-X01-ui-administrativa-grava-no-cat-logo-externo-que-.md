# PLA-X01 — UI administrativa grava no catálogo externo, que agora é somente leitura

- Origem: Itens adicionais descobertos na verificação (sem etapa própria no plano) (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o admin clica em "salvar" em produtos, fornecedores e técnicas e recebe erro; parece sistema quebrado.

## Estado real conferido

Produtos: src/pages/admin/AdminProductFormPage.tsx:30,380-437 já trava `CATALOG_READ_ONLY = true`, mostra alerta 'Catálogo somente leitura' e bloqueia o submit com toast, sem tentar gravar no catálogo externo. Fornecedores: SuppliersManager é chamado com `readOnly` em src/pages/admin/AdminCadastrosPage.tsx:96 e o diálogo de salvar nem é montado (SuppliersManager.tsx:29). 'Técnicas' (TechniquesManager) grava em tabela local própria, não no catálogo externo, então não se aplica o mesmo bloqueio.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): Produtos: src/pages/admin/AdminProductFormPage.tsx:30,380-437 já trava `CATALOG_READ_ONLY = true`, mostra alerta 'Catálogo somente leitura' e bloqueia o submit com toast, sem tentar gravar no catálogo externo. Fornecedores: SuppliersManager é chamado com `readOnly` em src/pages/admin/AdminCadastrosPage.tsx:96 e o diálogo de salvar nem é montado (SuppliersManager.tsx:29). 'Técnicas' (TechniquesManager) grava em tabela local própria, não no catálogo externo, então não se aplica o mesmo bloqueio.
