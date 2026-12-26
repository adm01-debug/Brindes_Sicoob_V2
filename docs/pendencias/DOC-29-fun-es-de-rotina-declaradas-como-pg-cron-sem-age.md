# DOC-29 — Funções de rotina declaradas como "pg_cron" sem agendamento

- Origem: Tema D — Rotinas agendadas (memórias .lovable, manifesto e documentos) (Documentação funcional)
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P2 | Esforco: P
- Impacto no negocio: baixo — mesmo gap de EDG-41, já resolvido no código; resta aplicar 1 migration e
  decidir EDG-55 para `error-monitor`.

## Estado real conferido (09/12/2026)

Duplicata exata de EDG-41 (mesmos 9 casos do levantamento G-02) — ver aquele doc para a tabela completa
de migrations. Todas têm `cron.schedule` + `net.http_post` + `x-sicoob-internal-secret` do Vault.

## O que falta (auditoria)

ver EDG-41.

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
- PARCIAL em 09/12/2026: resolvido junto com EDG-41, ver aquele doc.
- **BLOQUEADA_DECISAO** em 17/12/2026 (por EDG-55).
- O gap de agendamento fechou junto com o EDG-41: as 9 rotinas do levantamento estao em `cron.job` com
  `active=t` e `cron.job_run_details` sem nenhuma falha nas ultimas 48 h.
- O que resta e a publicacao da edge `error-monitor`, que devolve **404** porque o plano estourou o teto de
  vagas de Edge Function. E a mesma decisao registrada em EDG-55 (despublicar + republicar), nao codigo.

## Estado final (28/12/2026)

**Esta ficha estava errada.** Ela afirma que `connections-health-check` não tem migration de
agendamento. Tem: `supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql:246-277`
agenda o job a cada 15 minutos (`7,22,37,52 * * * *`), chamando
`public.dispatch_sicoob_connections_health_check()`, e a mesma migration **verifica por asserção**
(linhas 435-457) que o job existe, está ativo, com essa cadência e esse comando — se não estiver,
a migration falha em vez de passar em silêncio. Se o Vault não estiver configurado, não agenda e
avisa; e se houver job agendado sem Vault válido, a migration também falha.

Também trata o caso de reaplicação: `cron.unschedule` roda antes do `cron.schedule`, então aplicar
duas vezes mantém um job só, nunca dois.

**Verificação:** `scripts/qa/simular-agenda-health-check.py`, rodado em `postgres:16-alpine`
descartável com `cron`/`vault`/`net` mínimos e aplicando o bloco real da migration — **8 casos, todos
aprovados**: sem Vault não cria job; com Vault cria exatamente 1; cadência de 15 min; comando correto;
job ativo; reaplicar não duplica; a asserção passa com a cadência certa e **derruba a migration** com
cadência errada. Ligado em `ci.yml` e `sicoob-ci.yml`.

**O que continua aberto e não é agendamento:** `cleanup-novelties` só sai com a despublicação real
(EDG-32/EDG-55, bloqueado pelo teto de funções do Supabase); `error-monitor` está agendado mas a edge
nunca subiu em produção (mesmo bloqueio, EDG-55); e `supabase/cron/cron-config.sql` é script manual
legado fora de `supabase/migrations/` — apagar é limpeza, não bug, e fica para quando EDG-55 liberar.
