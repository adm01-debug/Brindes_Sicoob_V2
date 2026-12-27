# Storage — órfãos e retenção (SIC-101)

## Por que existe

Bucket do Supabase cobra por byte guardado e a regra de guarda não estava
escrita em nenhum lugar. Dois cenários comuns:

- **Órfão** — o upload grava o objeto e o insert no registro falha (ou a
  function cai entre os dois passos). O arquivo fica sem dono. O upload de
  arte apaga o objeto quando o insert falha, mas não há garantia se a rede
  cair no meio.
- **Expirado** — documento já passou do prazo de guarda e continua ocupando
  espaço.

## Onde está a regra

`src/lib/sicoob/storage-retention.ts` — prazos por bucket, motivo declarado,
tabela que prova a existência do arquivo. É a única fonte: mudar prazo ali
muda a varredura.

| Bucket | Prazo | Motivo |
| --- | --- | --- |
| `sicoob-order-documents` | 5 anos | documento fiscal e comprovante de entrega |
| `sicoob-document-quarantine` | 7 dias | quarentena de inspeção |
| `mockup-art-files` | 2 anos | arte de personalização do cooperado |

## Como rodar

Na raiz do repositório, com `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`:

```bash
# relatório (não apaga nada)
node scripts/sicoob/storage-gc.mjs

# relatório em JSON, para guardar como evidência
node scripts/sicoob/storage-gc.mjs --json > /tmp/gc.json

# apagar de verdade (teto de 200 objetos)
node scripts/sicoob/storage-gc.mjs --executar
```

## Regras de segurança que o código aplica

1. **Sem `--executar` nada é apagado.** O padrão é relatório.
2. **Teto por execução** (`--limite`, padrão 200). Regra errada não apaga mil arquivos de uma vez.
3. **Carência de 24h para órfão.** Upload e insert não são atômicos; objeto de minutos atrás pode ser de operação em andamento.
4. **Data ilegível → preserva.** Na dúvida, nunca apaga.
5. **Órfão é por ausência no registro**, não por "parece velho".

## Ordem recomendada na primeira execução

1. Rode o relatório.
2. Salve o JSON como evidência em `docs/evidencias/`.
3. Rode `--executar --limite 10` e confira que só órfãos saíram.
4. Depois libere o teto normal.

## Testes

`tests/lib/sicoob/storage-retention.test.ts` cobre carência, preservação dentro
do prazo, expiração, data ilegível e o resumo de desperdício.
