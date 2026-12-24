# Restauracao point-in-time (PITR)

## O que este runbook cobre, e o que nao cobre

Cobre: recuperar o banco para **um instante** antes de um estrago (UPDATE sem WHERE, DELETE em massa,
corrupcao logica, migration que moveu dado errado), que o restore de dump **nao** resolve — o dump mais
recente e sempre o da janela anterior, e ele nao desfaz um erro ocorrido depois.

Nao cobre: perder a instancia inteira ou a regiao. Para isso a recuperacao e por **restore de dump**,
ja ensaiado e provado — ver `DATABASE_RESTORE.md` e o cron semestral de `prova-de-restore.yml`.

## Estado real do PITR neste projeto

**NAO VERIFICADO.** Registrado assim em `docs/DR.md` §2 e §4. A Management API responde
**403** (`account does not have the necessary privileges`) com o token disponivel, e o endpoint de
backups responde **404**. O que se sabe: o servidor e PostgreSQL 17.6 com `archive_mode=on` e
`archive_command=admin-mgr wal-push`, ou seja, **o mecanismo existe**; a janela e o `pitr_enabled` so
se confirmam no painel ou com um token de dono do projeto.

Enquanto o PITR nao estiver confirmado, o RPO comprovado deste sistema e **24 horas** (o do dump
semestral ensaiado), nao os minutos que o PITR promete. Nao escreva "temos PITR de 7 dias" em documento
de negocio antes de a primeira pergunta deste runbook ter resposta.

## Passo 0 — antes de qualquer coisa: confirmar que o PITR existe

```bash
curl -s -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/database/backups" | jq '{pitr_enabled, physical_backup_data}'
```

- `pitr_enabled: true` + lista de backups fisicos = existe. Anote a janela (`retention_days`).
- 403 = o token nao tem privilegio de dono. **Pare** e obtenha o token certo: este e o unico caminho
  oficial e nao ha como "contornar" por SQL.
- 404 = PITR nao contratado no plano. A recuperacao volta a ser o dump.

Sem resposta positiva aqui, o resto deste runbook nao se aplica.

## Passo 1 — ancorar o instante alvo

Nao use "ha 20 minutos". Use um **evento**: o `id` do registro, o horario do log da Edge Function, o
`created_at` da linha vizinha que sobreviveu. Dois minutos a mais podem incluir escritas legitimas que
voce nao quer perder de novo.

```sql
-- ultima linha boa conhecida
SELECT id, created_at FROM public.<tabela> WHERE id = '<ultimo_registro_bom>';
```

Registre por escrito o instante alvo e o motivo antes de tocar em nada. Depois do restore, ninguem
consegue reconstruir esse raciocinio.

## Passo 2 — restaurar em um projeto NOVO, nunca no atual

PITR restaura para uma **instancia nova**. Isso e uma vantagem enorme: o banco atual continua de pe,
com o dado errado mas com todos os outros dados corretos, enquanto voce compara.

1. Crie um projeto novo no Supabase (mesma regiao).
2. Painel -> Database -> Backups -> Point in Time -> escolher o instante do passo 1.
3. Espere o restore terminar (minutos a dezenas de minutos, nao segundos).
4. **Antes de religar nada:** confira as contagens.

```sql
SELECT count(*) FROM public.<tabela_afetada>;
SELECT id, created_at FROM public.<tabela_afetada> WHERE id = '<ultimo_registro_bom>';
```

## Passo 3 — escolher entre promover a instancia ou extrair o dado

Duas saidas legitimas, com custos bem diferentes:

| Saida | Quando | Custo |
|---|---|---|
| **Extrair o dado** e aplicar no banco atual por SQL revisado | o estrago e localizado em poucas tabelas; o resto do banco esta bom | minutos. Exige cuidado com FK, triggers e o guard de governanca |
| **Promover a instancia nova** | o estrago e amplo (migration que reescreveu dado em varias tabelas) | horas. Exige reconfigurar secrets, Edge Functions, cron, URLs, e aceitar que **tudo depois do instante alvo se perde** |

Por padrao, **extraia o dado**. Promover instancia e a excecao, e quando for, liste explicitamente tudo
o que sera perdido (pedidos, aprovacoes, verbas criadas depois do instante) e leve essa lista para quem
decide o negocio antes de executar.

## Passo 4 — fechar

- Repita a query de conferencia no banco atual, com o mesmo `id` de ancora.
- Rode os checks de invariante que o repositorio ja tem (`scripts/check-migrations-applied.mjs`,
  contagem de linhas das tabelas financeiras).
- Apague o projeto de restore. Ele contem copia integral de producao; deixar de pe e vazamento.
- Escreva o que aconteceu em `docs/pendencias/` ou em incidente — inclusive qual foi o instante alvo e
  por que.

## O que este runbook nao substitui

O ensaio. Um runbook escrito por quem nunca executou e exatamente o problema que a ficha PLC-31
descreve. A primeira execucao real precisa ser **treino**: um estrago proposital num projeto
descartavel, restaurar, cronometrar e corrigir este texto com o que doeu.
