# QA-66 — Alegações de DR não verificadas (PITR, versionamento de buckets, replicação)

- Origem: O. Backup e DR (Testes, CI e infraestrutura)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P1 | Esforco: P
- Impacto no negocio: a diretoria pode contar com uma proteção de dados que não foi contratada.

## Estado real conferido

PARCIAL — `DR.md` corrigido e teste de restore executado em 2026-12-13; confirmação do plano segue bloqueada.

- PITR: **não verificado**. A Management API responde 403 (`account does not have the necessary
  privileges`) com o token disponível e o endpoint de backups responde 404. Não há evidência de que os
  snapshots existam.
- `DR.md` §2 agora marca o PITR como não verificado; §4 registra o teste realmente executado
  (305/305 tabelas, 371.501/371.501 linhas, 24 s) e o que **não** foi testado (Storage, login pós-restore).
- Versionamento de buckets e replicação regional: permanecem como alegação sem prova. Medido apenas que
  há 14 buckets e 0 objetos em `storage.objects`.

## O que falta (auditoria)

- Confirmar no painel do Supabase: plano contratado, PITR/backups e retenção.
- Provar versionamento de bucket (subir, sobrescrever, recuperar versão anterior).

## Camadas afetadas

- `docs/DR.md` (corrigido)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- A diretoria não deve contar com RPO de 24 h nem PITR enquanto não houver confirmação.

## Dependencias

- Acesso ao painel/credencial com privilégio de dono do projeto Supabase.

## Criterio de aceite

- [x] `DR.md` corrigido e alinhado ao que foi medido
- [ ] plano/PITR confirmado no painel
- [ ] versionamento de bucket provado

## Estado final

- PARCIAL: documentação honesta; confirmação externa pendente.