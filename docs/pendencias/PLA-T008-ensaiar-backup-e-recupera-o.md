# PLA-T008 — Ensaiar backup e recuperação

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: M
- Impacto no negocio: se o banco corromper, não há prova de que dá para voltar, nem de quanto tempo levaria.

## Estado real conferido

PARCIAL — ensaio executado em produção em 2026-12-13; PITR e Storage ficaram fora.

Medido: dump `-Fc` de 23,1 MB em ~3m20s; restore em `postgres:17-alpine` descartável em **24 s**;
**305/305 tabelas** (`public` + `auth` + `storage`) e **371.501/371.501 linhas**. O dump inclui os
schemas `auth` e `storage`, portanto usuários e metadata de arquivos foram restaurados junto.

Vínculo banco × anexos: produção tem **14 buckets e 0 objetos** em `storage.objects`, e nenhuma linha de
`art_file_attachments`, `generated_mockups` ou `order_invoices` aponta para o Storage. Não há vínculo a
validar hoje — a restauração de metadata não perde nada.

RTO medido para o banco: ~3m20s (dump) + 24 s (restore). RPO real = intervalo entre dumps executados,
não as 24 h prometidas no `DR.md`.

## Achado de 23/12: o ensaio nunca havia rodado

`gh run list --workflow=prova-de-restore.yml` devolvia **lista vazia**: o workflow
`.github/workflows/prova-de-restore.yml` (PLC-27/QA-65) existe desde que foi escrito,
mas **nunca executou nenhuma vez**. Restore que so roda quando alguem lembra nao e plano
de recuperacao.

Providenciado nesta data: `gh workflow run prova-de-restore.yml --ref main` ->
run [51833034226](https://github.com/adm01-debug/Brindes_Sicoob_V2/actions/runs/51833034226).
O workflow faz dump com hash, restaura num Postgres descartavel do runner e compara as
contagens de `public`; nao escreve no banco de origem.

Lacunas que continuam abertas (dependem de credencial de dono do projeto, nao de codigo):
- **PITR** — API de gestao responde 403; endpoint de backups responde 404.
- **Storage** — objetos nao fazem parte do dump logico. Hoje sao 0 objetos, entao nao ha o
  que restaurar, mas o teste precisa cobrir quando houver arquivo.
- **Auth ponta a ponta** — as tabelas restauram, o login apos o restore nao foi exercitado.

## O que falta (auditoria)

- Confirmar PITR: API de gestão responde **403** (`account does not have the necessary privileges`) e o
  endpoint de backups responde **404**. Depende de credencial com privilégio de dono do projeto.
- Restaurar **objetos de Storage** num projeto isolado: não faz parte do dump lógico. Hoje é vazio
  (0 objetos), mas quando houver arquivos o teste precisa cobrir.
- Ensaiar Auth ponta a ponta (login após restore): as tabelas foram restauradas, o login não foi testado.

## Camadas afetadas

- `scripts/db/test-restore.mjs`, `docs/RUNBOOKS/DATABASE_RESTORE.md`, `docs/DR.md`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Continuidade: pedidos, verbas, aprovações e usuários ficam recuperáveis com tempo medido.

## Dependencias

- Credencial da Management API com privilégio de dono, para PITR.

## Criterio de aceite

- [x] banco restaurado em ambiente isolado com contagens conferidas
- [x] RTO medido
- [ ] PITR confirmado
- [ ] Storage e login testados após restore

## Estado final

- PARCIAL: recuperação do banco comprovada e medida; PITR e Storage não cobertos.