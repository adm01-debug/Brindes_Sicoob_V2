# DOC-20 — Cadastros administrativos (produtos, fornecedores, preços de gravação) não gravam nada

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o administrador preenche o formulário e sempre recebe erro; tempo perdido e chamados.

## Estado real conferido

RESOLVIDO — a decisão foi tomada e está aplicada no código: catálogo é somente leitura, a escrita fica no sistema de origem.

## O que falta (auditoria)

decisão: ou retirar as telas de escrita (o catálogo é só leitura) e documentar que a manutenção é no sistema de origem, ou criar um canal de escrita autorizado.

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

- RESOLVIDO

## Verificação (dev sênior, branch copilot/chore-stub5-241223-2000)

A ficha pedia uma decisão: retirar as telas de escrita ou criar um canal autorizado. A decisão já está no
código e é a primeira: **o catálogo é somente leitura aqui, a manutenção é no Promo Gifts V4**. O que conferi
aba por aba do `AdminCadastrosPage`:

| Aba | Situação real |
| --- | --- |
| Produtos | `AdminProductFormPage.tsx:381` bloqueia com "Catálogo somente leitura: o produto é mantido no Promo Gifts V4" e `:428/:440` esconde as ações de escrita. |
| Fornecedores | `<SuppliersManager readOnly />` (`AdminCadastrosPage.tsx:105`). |
| Personalização (gravação) | Grava de verdade: `TechniquesPanel` alterna ativo via `toggleStatus` (`useTecnicasUnificadas`); `PricingPanel` é consulta de preços; `TechniquesManager` é somente leitura (`readOnly = true`) porque a técnica vem do BD Externo Promobrind; grupos, regras e por-produto têm mutations (`product-groups/useProductGroups`, `personalization-manager`). |
| Ramos e segmentos | Grava de verdade (`ramos-segmentos-manager/mutations.ts:42,83` fazem create e update). |

Conclusão: nenhum formulário "preenche e sempre dá erro". As telas que não gravam dizem na tela que são
somente leitura, apontando o sistema de origem. Não há canal de escrita novo a construir: isso seria duplicar
o dono do dado (Promo Gifts V4), o que é proibido no ecossistema.

Ponto de atenção registrado (não é desta ficha): `TechniquesManager` nunca recebe `readOnly={false}` e por
isso `TechniqueFormDialog`, `update` e `remove` ficam inalcançáveis na UI — trabalho incompleto de outro
agente que foi mantido (não apagado) e deve ser ligado só se o catálogo de técnicas passar a ser editável aqui.
