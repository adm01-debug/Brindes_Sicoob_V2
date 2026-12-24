# FE-192 — Exportação Excel da lista de clientes (guia de integração não executado)

- Origem: 19. Outros módulos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a base de clientes não sai do portal para planilha.

## Estado real conferido

**IMPLEMENTADO.** A auditoria olhou `docs/EXCEL_INTEGRATION_GUIDE.md`, viu a seção
"Próximos Passos (Manual)" e concluiu que a exportação de clientes não existia. O
guia é que envelheceu — o código foi feito depois e o passo manual nunca foi
riscado do documento.

| O que a ficha pede | Onde está |
| --- | --- |
| Exportar clientes | `src/pages/ClientsPage.tsx` — botão "Exportar Excel" (`:395`), handler `exportarBaseDeClientes` (`:291`) |
| Colunas e formatação | `src/lib/crm/client-export.ts` — `CLIENT_EXPORT_COLUMNS`, `buildClientExportRows` |
| Teste | `tests/lib/client-export.test.ts` |

Duas decisões que o código tomou e que a ficha nem mencionava:

1. **Exporta a base filtrada inteira, não a página visível.** `fetchAllCrmCompanies`
   recusa acima de 10.000 registros em vez de entregar planilha parcial — planilha
   que parece completa e não é custa caro numa decisão comercial.
2. **Respeita a busca e a ordenação da tela.** `correspondeAoTermo` filtra por nome,
   CNPJ e cidade, e `sortClients` aplica a mesma ordem da lista. O que sai na
   planilha é o que o usuário está vendo.

## O que faltava de verdade

`docs/EXCEL_INTEGRATION_GUIDE.md` abre com "Próximos Passos (Manual)" e manda o
leitor colar código no `QuotesListPage` — instrução que **não é mais verdade**
(`QuotesListPage.tsx` não usa `ExportExcelButton`) e que expõe `formatStatus`, um
detalhe interno. Guia assim faz o próximo agente refazer trabalho pronto ou colar
código incompatível. O guia ficou com o estado real dos utilitários e sem a receita
de colagem.

## Verificado

```
npx vitest run tests/lib/client-export.test.ts tests/lib/crm tests/components/pages/ClientsPage
-> 24/24
grep -n 'ExportExcelButton' src/pages/QuotesListPage.tsx -> nenhum (a receita do guia está morta)
```

**NÃO VERIFICADO:** baixar a planilha num navegador real com mais de 10.000 clientes
(o limite de recusa existe no código, mas o caminho de erro não foi exercitado
contra dados reais).

## Guia reescrito — cada referência conferida

`docs/EXCEL_INTEGRATION_GUIDE.md` citava, como se existissem:

| Referência do guia antigo | Realidade |
| --- | --- |
| `src/components/export/ExportExcelButton.tsx` | **Não existe** — a pasta `src/components/export/` não existe |
| `src/pages/OrdersListPage.tsx` | **Não existe** |
| `src/pages/ClientList.tsx` | **Não existe** |

Conferência feita arquivo por arquivo do guia novo (7 caminhos + 5 exportações +
o `:395` do botão): **todos batem**. O guia agora documenta o estado real e a
convenção (regra de exportação em módulo testável, não na página), sem receita
de colagem.

## Estado final

- PRONTO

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
