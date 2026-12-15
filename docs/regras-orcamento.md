# Regras de preço e custo do orçamento

Documento criado para fechar o PLA-T037. Vale para o servidor
(`public.save_quote_atomic`), para o editor de orçamento e para a conversão em pedido.

## 1. Preço unitário do item (`quote_items.unit_price`)

- O preço final por unidade é **negociado pelo vendedor** a partir do catálogo.
  O catálogo é a referência de partida; o valor gravado é o que o vendedor
  confirmou na negociação.
- O servidor **não recalcula** o preço unitário: ele aceita o valor enviado e
  aplica as travas de forma (numérico, `>= 0`) e de consistência com os totais
  do orçamento (`subtotal`, `total` e `total_cost` conferidos com tolerância de
  1 centavo em `20261013123000_preserve_atomic_quote_save_under_governance.sql:138-142`).
- O `unit_cost` (custo) alimenta a margem. Ele nunca aparece no material que
  vai ao cliente; telas de proposta usam apenas `unit_price`.

## 2. Custos de personalização (`quote_item_personalizations`)

- `setup_cost` (preparação) e `unit_cost` (custo de aplicação por peça) vêm da
  tabela de gravação consultada pelo simulador (`SpotPricing`/`TechniqueSelector`).
- `personalized_quantity`, quando ausente, assume a quantidade do item.
- **`total_cost` é derivado no servidor**, não aceito como verdade:

  ```
  total_cost = round(setup_cost + unit_cost × personalized_quantity, 2)
  ```

  Migration `20261204143000_coerencia_de_custos_da_personalizacao.sql`.
- Se o navegador enviar `total_cost` e ele divergir do derivado em mais de
  1 centavo, o salvamento falha com `22023` e a mensagem
  "O total da personalização do item N não corresponde a setup + custo unitário x quantidade."
- `setup_cost`, `unit_cost` e `personalized_quantity` precisam ser `>= 0` e
  `> 0` respectivamente; quantidades de cores e posições também são positivas.
- O total da personalização compõe o subtotal **antes** da margem
  (`v_markup`) e do desconto, e é somado ao `total_cost` do orçamento.

## 3. Alçadas e aprovação

- Desconto acima do teto da cooperativa e valor acima da verba seguem a
  validação do banco (PLA-T056): a transição de status consulta a verba e o
  teto do plano de ação e recusa o que excede. Ver `public.validate_sicoob_order_budget`.
- Nenhuma tela pode gravar `total` ou `discount_amount` divergente dos itens:
  o servidor confere e recusa.
- A alçada do PA (`pa_budgets.limite_alcada` da competência) vale no servidor já
  na etapa de orçamento, não só na confirmação do pedido: o gatilho
  `zzzz_quote_respects_pa_alcada` recusa com 23514 a entrada no fluxo comercial
  (`pending`, `sent`, `pending_approval`, `pending_singular_approval`) e o
  aumento de valor de orçamento já enviado. Rascunho não reserva verba; PA sem
  alçada configurada e `service_role` não são bloqueados (SIC-026).

## 4. Frete

- `shipping_type` `fob`/`fob_pre` soma `shipping_cost` ao total; `cif` não soma.

## 5. Histórico

- Cada salvamento grava versão (`p_history`) com os totais calculados; a
  conversão em pedido usa a versão aprovada. Alterar um orçamento aprovado não
  reescreve o pedido.

## 6. Tributos da proposta (`quotes.taxes_included` / `taxes_pending`)

- A tela de condições comerciais envia duas listas de texto: tributos já
  **incluídos** no preço e tributos **pendentes** de definição.
- `save_quote_atomic` grava as duas colunas (PLB-10). Antes disso o valor era
  enviado, ignorado pelo servidor e a proposta saía como "não informado".
- `public.quote_tax_list` normaliza: apara espaços, descarta itens vazios e
  remove repetidos; a constraint `quotes_taxes_included_sem_vazio` recusa string
  vazia dentro do array. Item que não seja texto ou com mais de 64 caracteres é
  recusado com erro 22023.
- Edição sem as chaves `taxes_included`/`taxes_pending` no payload preserva o que
  já estava gravado (não zera).
- **A regra fiscal não está decidida** (PLB-58): o sistema registra o que o
  vendedor informou, não calcula tributo nem altera preço. Quem vende e fatura,
  regime e base de cálculo continuam pendentes de decisão do dono.
