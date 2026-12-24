# Guia de exportação Excel

> Reescreito em 24/12/2026 (FE-192). A versão anterior abria com uma seção
> "Próximos Passos (Manual)" que mandava colar código em `src/pages/OrdersListPage.tsx`
> e `src/pages/ClientList.tsx` — **nenhum dos dois existe** — e citava
> `src/components/export/ExportExcelButton.tsx`, que **também não existe**. Seguindo o
> guia, o leitor colava código incompatível ou refazia trabalho pronto. O que
> valia (as funções de formatação e a assinatura de `exportToExcel`) continua
> abaixo.

## O que existe de fato

`src/utils/excelExport.ts`:

| Export | Para que serve |
| --- | --- |
| `exportToExcel<T>(config)` | Gera e baixa um arquivo a partir de `columns` + `data` |
| `exportMultipleSheets<T>(…)` | Um arquivo com várias abas |
| `formatCurrency(n)` | `R$ 1.234,56` |
| `formatPercentage(n)` | Percentual em pt-BR |
| `formatStatus(s)` | Rótulo legível de status |

Tipo de configuração:

```ts
exportToExcel({
  filename: 'clientes',            // sem extensão
  columns: [{ key: 'Nome', header: 'Nome', width: 30 }],
  data: [{ Nome: 'ACME' }],
});
```

`key` é a propriedade da linha; `header` é o título na planilha. Se a linha já vier
com chaves legíveis, `header` repete a chave (é o que `src/lib/crm/client-export.ts`
faz).

## Telas que já exportam

Não precisa mexer nestas — a exportação existe e passa no teste:

| Tela | Botão | Observação |
| --- | --- | --- |
| `src/pages/ClientsPage.tsx:395` | "Exportar Excel" | Base filtrada **inteira**, não só a página; respeita busca e ordenação; recusa acima de 10.000 |
| `src/pages/OrdersPage.tsx` | Excel e PDF | Usa `@/utils/orderExportUtils` |
| `src/pages/QuotesListPage.tsx` | — | Importa o utilitário; confira no arquivo antes de duplicar |

## Como adicionar numa tela nova

1. A regra de negócio da exportação **não** mora na página. Como em
   `src/lib/crm/client-export.ts`: as colunas e o mapeamento linha a linha ficam num
   módulo testável, e a página só chama `exportToExcel` com o resultado.
2. Se a planilha deve conter tudo o que o filtro alcança (e não só a página), busque
   a lista completa **antes** de exportar — e recuse explicitamente acima de um
   teto em vez de entregar arquivo parcial. Planilha que parece completa e não é
   custa caro numa decisão comercial.
3. Exportação que falha avisa o usuário (`toast.error`), não silencia.
4. Escreva o teste do módulo de colunas, não da página: `tests/lib/client-export.test.ts`
   é o modelo.

## O que este guia não faz

Não lista "próximos passos" com código pronto para colar. Documento que diz o que
**falta** envelhece no dia seguinte e, pior, esconde o que já **foi feito** — foi
exatamente assim que a auditoria marcou a exportação de clientes como não
implementada quando ela já estava pronta e testada.
