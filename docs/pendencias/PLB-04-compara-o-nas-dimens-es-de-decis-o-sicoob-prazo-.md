# PLB-04 — Comparação nas dimensões de decisão Sicoob (prazo inventado)

- Origem: Catálogo e descoberta (Plano original, benchmark e backlog)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: o comprador escolhe o brinde com base num prazo que ninguém prometeu.

## Estado real conferido (18/12/2026)

A ficha dizia "NAO IMPLEMENTADO" e estava desatualizada: **duas das três partes já estão feitas**.

1. **Prazo inventado — JÁ CORRIGIDO** (antes desta sessão, por outro agente). O prazo saía de
   `"1-3 dias"` / `"5-10 dias"` derivado do status de estoque. Hoje sai de `product.leadTimeDays`, a
   mesma coluna que a ficha do produto usa, e produto sem prazo cadastrado mostra
   "Prazo não informado" em vez de um número inventado —
   `src/components/compare/CompareTableView.tsx:60-73` e `:250`, com comentário citando esta ficha.
2. **Quantidade normalizada — CORRIGIDO nesta entrega** (detalhe abaixo).
3. **Preço entregue (com frete) — ABERTO**. Continua sem frete por destino; o comparador compara
   preço de produto, não preço posto. Depende da PLB-09 (frete por destino), que não existe.

### Corrigido nesta entrega: custo total comparava quantidades diferentes

A linha calculava `preço × minQuantity do próprio produto`, com "menor é melhor". Num confronto entre
um produto de mínimo 50 e um de mínimo 500, isso premia automaticamente quem tem o menor mínimo, não
quem entrega mais barato. Exemplo real da conta antiga: um produto a R$ 3,00 com mínimo 50 marcava
R$ 150 e "ganhava" de um produto a R$ 2,00 com mínimo 500, que marcava R$ 1.000 — sendo 50% mais caro
por unidade. O vendedor lia "custo total menor" e levava a recomendação errada ao cliente.

Agora a linha cobra de todos a **mesma quantidade**: o maior dos mínimos entre os comparados, que é a
menor quantidade que todos conseguem atender. O rótulo diz qual é essa quantidade
("Custo total (500 un.)") e o subtítulo passou de "TCO" para "MESMA QUANTIDADE".

- `src/components/compare/CompareTableView.tsx` — `quantidadeNormalizada()`,
  `custoTotalNormalizado()` e `rotuloCustoTotal()` exportados; a linha passa a chamá-los.
- `tests/components/compare-custo-total-quantidade-normalizada.test.ts` — 9 casos, incluindo o
  confronto 50×500 que invertia o vencedor, e uma guarda de fiação que reprova se a linha voltar a
  multiplicar pelo mínimo de cada produto. Catraca provada: religando a conta antiga, 2 casos quebram.

**Ressalva honesta:** sem tabela de preço por faixa de quantidade no catálogo, o custo normalizado é
preço unitário × quantidade. Se o fornecedor der desconto por volume, o número real é menor. O rótulo
não promete desconto de faixa, e isso não existia na conta antiga tampouco.

## O que falta (auditoria)

tirar o prazo inventado; usar prazo real de produção e transporte; comparar preço entregue com quantidade normalizada.

## Camadas afetadas

- Frontend (comparador: `src/components/compare/`)

## Regras de negocio

- Comparação de custo só vale entre quantidades iguais. A quantidade comparável é o maior dos mínimos.
- Prazo exibido tem de vir de `leadTimeDays`; sem prazo cadastrado, dizer que não há prazo.
- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- `/comparar` (tabela detalhada). As outras visões do comparador (duelo, mobile, radar,
  apresentação) não têm linha de custo total — conferido por busca; só `CompareTableView` calculava.

## Dependencias

- Frete por destino (PLB-09) para a parte 3, "preço entregue".

## Criterio de aceite

- Prazo exibido vem do catálogo; sem prazo, a tela diz isso. ✅ feito antes desta sessão
- Custo total compara a mesma quantidade para todos os produtos. ✅ coberto por teste
- Preço entregue inclui frete por destino. ❌ aberto, depende da PLB-09

## Estado final

- PARCIAL — prazo e quantidade normalizada resolvidos e travados por teste; preço entregue com frete
  continua aberto e depende da PLB-09.
