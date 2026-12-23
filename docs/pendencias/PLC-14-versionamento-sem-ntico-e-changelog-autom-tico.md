# PLC-14 — Versionamento semântico e CHANGELOG automático

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: não dá para saber qual versão está em produção nem voltar a uma versão conhecida.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

automação de release e tags por versão.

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

---

## Fechamento (auditoria 2026-12-24)

**Decisão: não automatizar release por commit — a premissa da ficha não se aplica a este repo.**

O que foi conferido:

| Item | Evidência |
| --- | --- |
| `CHANGELOG.md` existe e segue Keep a Changelog | `CHANGELOG.md:1-7` |
| Quem escreve o CHANGELOG **não é o humano** | `scripts/supabase_snapshot/snapshot.py:19` — "CHANGELOG.md recebe um diff semântico por categoria a cada mudança" |
| Quem o executa | `.github/workflows/contexto.yml:164,234` — job "Produtor supabase/ (snapshot.py)" |
| Versão do pacote | `package.json` → `2.0.0`, manual |
| Tags de versão | nenhuma; só `arquivo/*` (preservação de branches, regra de não-perda) |
| semantic-release / release-please / `gh release create` | zero ocorrências em `.github/workflows/` e `scripts/` |
| Entrega em produção | `.github/workflows/pipeline-entrega.yml` — `workflow_dispatch` com confirmação `ENTREGAR`, só a partir da `main`, com sonda antes e depois |

**Por que não implementar.** O CHANGELOG deste projeto é o registro do estado do banco, gerado
automaticamente a cada mudança de schema. Aplicar `semantic-release` sobre ele criaria uma segunda
fonte de verdade: a ferramenta reescreveria o arquivo a partir de conventional commits e o snapshot
o sobrescreveria na execução seguinte. A entrega em produção já é governada por `pipeline-entrega.yml`
(ref obrigatoriamente `main`, confirmação digitada, sonda pré e pós-deploy), o que é mais seguro que
uma tag automática.

A parte que faltava de verdade — garantia de que o histórico respeita a convenção — foi entregue em
**PLC-13** (`scripts/validate-commit-msg.mjs` + `.husky/commit-msg`), o que torna o CHANGELOG
rastreável e dispensaria o passo de geração automática caso ele venha a ser adicionado.

**Se o dono quiser um número de versão visível**, o caminho barato é o job de entrega gravar a
versão publicada num arquivo (`VERSION`) e taggear a `main` no momento da `ENTREGAR`. Fica registrado
como próximo passo, não como pendência aberta.
