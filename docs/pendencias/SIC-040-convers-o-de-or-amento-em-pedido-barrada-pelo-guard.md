
## Comportamento EXERCITADO (fecha o que faltava)

O que faltava era exercitar a cadeia. Reproduzida em Postgres 16 descartável com
as três peças reais copiadas das migrations (guard vigente de
`20261222203000_sic056_*:85`, núcleo e wrapper de
`20261013120512_fix_quote_governance_writers_and_freeze_content.sql:10-30`):

1. **guard barra escrita direta** — `UPDATE quotes SET status='hack'` sem a flag
   levanta `42501`. O guard não é decorativo;
2. **wrapper converte** — `convert_quote_to_sicoob_order(uuid)` devolve a linha
   (`PED-1`, `converted`, `100`) e o `quotes.status` vira `converted`;
3. **flag restaurada no sucesso** — `app.quote_governance_write` não fica em
   `'true'` depois da chamada;
4. **flag restaurada no erro** — forçando exceção dentro do bloco, a flag
   continua vazia; não vaza contexto para a próxima escrita.

Conclusão: a conversão de orçamento aprovado em pedido funciona; o único motivo
de ter parecido travada era o guard estar sem o contexto, e o wrapper resolve
isso. Nenhuma ação pendente.
