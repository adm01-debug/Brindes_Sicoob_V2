# Sincronizacao entre sistemas

Diretriz do dono (2026-12-03): cada tema tem **um** sistema dono, e o Brindes guarda uma **copia
espelhada por rotina**. Nunca duas verdades sobre o mesmo fornecedor, produto ou colaborador.

## Regra

```
[Sistema dono]  --rotina de espelhamento-->  [copia local somente leitura]  -->  telas do portal
```

- Edicao acontece **so** no sistema dono.
- O portal nunca escreve no sistema dono.
- A copia local carrega `source_id`, `synced_at` e `source_hash`, para auditoria e para detectar
  alteracao e remocao no dono.

## Quem e dono de cada tema

| Tema | Sistema dono | `project_ref` |
|---|---|---|
| Produto, grade, imagem, tecnica, opcao de personalizacao, preco de tabela | Promo Gifts V4 | `doufsxqlfjyuvxuezpln` |
| Empresa, contato, fornecedor, transportadora, endereco, e-mail, telefone | Singu V2 | `pgxfvjmuubtbowutlide` |
| Colaborador, cargo, departamento | Departamento Pessoal V3 | `frjbfeamybqsejlvmqbl` |
| Cooperativa, PA, verba, pedido, alcada, orcamento | Brindes Sicoob (proprio) | `cfmzkthhgliqelozlmwu` |

Volumes medidos na origem: Singu V2 tem 57.475 empresas, 754 fornecedores, 114 transportadoras e
4.755 contatos. Departamento Pessoal V3 tem 16 colaboradores, 14 cargos e 11 departamentos.

## Por que espelhar em vez de consultar ao vivo

1. **Latencia e custo**: 57.475 empresas nao podem ser filtradas a cada render; a copia local usa
   indice e `JOIN` com pedido e cooperativa no mesmo banco onde o RLS ja existe.
2. **Resiliencia**: a chave `service_role` do CRM esta truncada em producao (ver DAT-03 em
   `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv`). Consulta ao vivo em cada
   tela transforma uma falha de credencial em varias telas quebradas; o espelhamento concentra o
   problema num job que pode avisar.
3. **Historico da decisao**: o pedido guarda o retrato do fornecedor e do cliente no momento da
   compra, e nao o valor de hoje.

## O que nao se espelha (protecao de dado pessoal)

Do Departamento Pessoal copiam-se apenas: `nome_completo`, `cargo`, `departamento`, `status`,
`matricula`, `email_corporativo`, `user_id`. Ficam fora: CPF, RG, salario, dados bancarios,
dependentes, documentos, exames e dados de saude.

## Rotina

- Frequencia sugerida: fornecedores e transportadoras a cada hora; colaboradores uma vez por dia;
  empresas e contatos sob demanda (importacao do cliente no orcamento), porque o volume muda raramente.
- Padrao de agendamento ja existente no repositorio: `pg_cron` -> funcao `SECURITY DEFINER` que le
  `vault.decrypted_secrets` e chama a edge function com `net.http_post`
  (`supabase/migrations/20261201220000_agenda_watchers_de_preco.sql:24-80`).
- Toda falha de rotina precisa aparecer para o admin; sincronizacao silenciosa quebrada recria o
  problema que esta regra existe para evitar.

## Relacao com as pontes existentes

- `crm-db-bridge` (Singu) ja permite `companies`, `contacts`, `company_addresses`, `company_social_media`,
  `contact_emails`, `contact_phones`, `customers`, `suppliers`, `carriers`
  (`supabase/functions/crm-db-bridge/index.ts:267-270`). A rotina de espelhamento usa essas mesmas
  tabelas, sem criar caminho novo.
- `external-db-bridge` (Promo Gifts V4) e **somente leitura por contrato**
  (`supabase/functions/_shared/external-read-only.ts`). O espelho de produto respeita esse contrato.
