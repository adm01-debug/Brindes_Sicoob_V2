# Baseline do banco — referência, não migration

O banco oficial não é reconstruído por `supabase/migrations/` sozinho: o repositório
carrega passivo histórico de ledger (parte do schema foi aplicada fora do Git). Estes dois
arquivos fecham essa lacuna.

| Arquivo | O que é | Aplicável? |
| --- | --- | --- |
| `supabase/schema-baseline.sql` | dump `schema-only` do schema `public` (tabelas, funções, policies, triggers, índices, views) | **Não.** É referência: restaura um projeto vazio, não se aplica em cima do banco existente |
| `supabase/reference_data.sql` | `data-only` de seis tabelas sem as quais o produto não funciona | **Não.** É conferência de conteúdo |

Os dois são gerados por `scripts/db/dump-schema-baseline.mjs` e conferidos por
`.github/workflows/schema-baseline-drift.yml`, semanalmente.

## Por que existe

Sem uma fotografia oficial do banco não dá para comparar nem restaurar com confiança. Um
desastre, um projeto novo ou uma cooperativa nova dependiam de alguém reconstruir o schema
de cabeça.

## Tabelas de referência

A lista é fechada em código (`REFERENCE_TABLES`), não descoberta do banco — crescer o arquivo
versionado com dados novos exige decisão explícita, não o próximo `pg_dump`.

| Tabela | Por que precisa estar aqui |
| --- | --- |
| `sicoob_centrais` | vínculo Singular ↔ Central; sem ele não há visão consolidada |
| `sicoob_temas` | identidade visual por cooperativa |
| `permissions` | sem linhas, a matriz de acesso nega tudo |
| `role_permissions` | o mapa papel → permissão |
| `notification_templates` | texto de toda notificação transacional |
| `category_icons` | ícone de categoria no catálogo |

Nenhuma tabela com dado pessoal entra. O teste `tests/scripts/dump-schema-baseline-reference.test.ts`
reprova a inclusão de nomes como `profile`, `user`, `lead`, `contact`, `customer`.

## Como gerar

```bash
SUPABASE_DB_URL=postgresql://... node scripts/db/dump-schema-baseline.mjs
```

Regrava os dois arquivos. Revise o diff antes de commitar: linha alterada em
`reference_data.sql` é mudança de conteúdo em produção (uma permissão a menos, um tema
alterado), não cosmético.

## Como conferir

```bash
SUPABASE_DB_URL=postgresql://... node scripts/db/dump-schema-baseline.mjs --check
```

Sai `0` quando produção e repositório estão idênticos; sai `1` apontando a primeira linha que
diverge e em qual arquivo. O `--check` confere **schema e dados**: schema em dia não dispensa
conferir as linhas, e antes desta versão ele respondia "em sincronia" com uma permissão já
apagada em produção.

## Estado deste arquivo

`reference_data.sql` está versionado com o cabeçalho e as contagens zeradas — o conteúdo
real depende de um `pg_dump` autenticado na produção, que ainda não foi executado. **Até ele
rodar, `--check` neste arquivo falha com divergência**, que é o comportamento seguro: falha
em vez de afirmar sincronia sem ter medido.

## Tag

O baseline não tem tag git própria. As tags `arquivo/<data>/<nome>` são de resgate de branch e
não marcam versão de banco. Se um dia houver necessidade de versionar o baseline, use
`baseline/<AAAA-MM-DD>` e registre aqui o commit correspondente.