# QA-65 — Restore nunca testado; backup lógico e runbooks de recuperação não criados

- Origem: O. Backup e DR (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P1 | Esforco: M
- Impacto no negocio: o RTO de 2 h e o RPO de 24 h prometidos não têm nenhuma prova, e em caso de desastre ninguém sabe se a recuperação funciona.

## Estado real conferido

PARCIAL — restore testado e runbook escrito em 2026-12-13; falta apenas o agendamento periódico.

- Restore executado contra produção: 305/305 tabelas (`public` + `auth` + `storage`),
  371.501/371.501 linhas, 24 s, `exit 0`.
- Runbook: `docs/RUNBOOKS/DATABASE_RESTORE.md` (comando único, o que o script faz, fatos medidos,
  recuperação de incidente e limite conhecido do PITR).
- Automação: `scripts/db/test-restore.mjs` (dump com hash, restore em Postgres descartável de mesma major,
  comparação de contagens, tabelas voláteis ignoradas).
- **Dump não é versionado**: 23 MB de dado de produção com PII não entra no git. É gerado sob demanda
  e apagado ao fim; `--keep-dump` preserva para inspeção manual.

## O que falta (auditoria)

- Calendário semestral de ensaio. Precisa de workflow agendado + secret da string de conexão —
  é `.github/workflows`, portanto não foi criado sem autorização do dono.

## Camadas afetadas

- `scripts/db/test-restore.mjs`, `docs/RUNBOOKS/DATABASE_RESTORE.md`, `docs/DR.md`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Continuidade do negócio: pedidos, verbas e aprovações ficam recuperáveis e há prova do tempo real.

## Dependencias

- Secret da string de conexão, para o ensaio agendado.

## Criterio de aceite

- [x] dump com hash
- [x] restore em ambiente descartável com contagens conferidas
- [x] runbook de recuperação
- [ ] calendário semestral (workflow agendado)

## Estado final

- PARCIAL: capacidade e procedimento comprovados; falta o ensaio periódico automatizado.
---

## Fechamento (auditoria 2026-12-24)

O restore **já estava provado** (305/305 tabelas, 371.501/371.501 linhas, 24 s) e o runbook existia.
Faltava exatamente o que a ficha dizia: nada garantia que o ensaio acontecesse de novo.

### O que foi feito

`prova-de-restore.yml` só tinha `workflow_dispatch` — dependia de alguém lembrar. Ensaio que só roda
quando se lembra não protege nada, e o dia do desastre é justamente o dia em que ninguém lembrou.

| Mudança | Efeito |
| --- | --- |
| `schedule: '0 4 1 1,7 *'` | ensaio automático no 1º de janeiro e 1º de julho, 04:00 UTC |
| job `notificar-falha` (`if: failure() \|\| cancelled()`) | ensaio vermelho abre issue agrupada, em vez de silêncio |
| input `tamanho_runners` removido | era vestigial: nunca era lido pelo job, prometia efeito que não existia |
| `docs/secrets.md` | `SUPABASE_DB_URL` agora lista `prova-de-restore.yml` como consumidor (só leitura, para o dump) |
| `docs/RUNBOOKS/DATABASE_RESTORE.md` | calendário documentado e ligação com a notificação |

Um restore que falha em janeiro aparece como issue, não como nada.

### Evidência

```
node scripts/check-secrets-inventory.mjs   → Inventario consistente (50 no codigo, 67 na tabela)
node scripts/check-workflow-supply-chain.mjs → 24 workflow(s), nenhum achado
actionlint .github/workflows/prova-de-restore.yml → OK
gh secret list → SUPABASE_DB_URL existe (criado 2026-09-28)
```

### O que NÃO foi verificado

O ensaio agendado nunca disparou — o próximo é 01/01/2027, 04:00 UTC. O dump real e o cron do GitHub
não foram exercitados depois desta mudança. `actionlint` aprova a sintaxe, não o comportamento.
