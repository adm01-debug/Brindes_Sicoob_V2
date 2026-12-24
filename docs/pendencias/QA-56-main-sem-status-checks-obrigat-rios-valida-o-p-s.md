# QA-56 — `main` sem status checks obrigatórios; validação pós-configuração nunca feita

- Origem: M. Branch protection e governança (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P0 | Esforco: P
- Impacto no negocio: qualquer código com teste quebrado pode ser mesclado e publicado, como já aconteceu (QA-38).

## Estado real conferido

PARCIAL - branch protection ATIVO com 10 checks obrigatorios (docs/agentes/github-ci.md:34-39): Gitleaks, npm audit, Analyze, Seguranca/contratos/build, e2e, bundle-stats, lighthouse, Verba/transacionais, Entrada responsiva, Validar origem. strict=true, enforce_admins=true, required_conversation_resolution=true (comentario de bot nao resolvido bloqueia merge). require_last_push_approval=false - DECISAO deliberada (um unico colaborador humano; docs/BRANCH_PROTECTION.md).

## O que falta (auditoria)

decidir se `sicoob-gate` entra no perímetro obrigatorio (hoje roda na esteira mas NAO lista entre os 10 checks obrigatorios) e registrar a validacao pos-configuracao. Manter nomes do perímetro canonico de docs/agentes/github-ci.md:34-39 e NAO reativar aprovação pos-push (decisao de BRANCH_PROTECTION.md).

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
- FECHADO em 2026-11-29 via `GET /repos/adm01-debug/Brindes_Sicoob_V2/branches/main/protection`: `strict=true`, `enforce_admins=true`, `required_conversation_resolution=true`, `allow_force_pushes=false`, `allow_deletions=false` e **10 contextos obrigatorios** (Gitleaks — Secret Scan, npm audit — CVE Scan, Analyze (javascript-typescript), Seguranca/contratos/build, e2e, bundle-stats, lighthouse, Verba e aprovacao transacionais, Entrada e demonstracao responsivas, Validar origem confiavel). Nenhum merge passa sem os 10 verdes, inclusive de administrador. Unico item deliberadamente desligado: `require_last_push_approval` (um colaborador humano — ver docs/BRANCH_PROTECTION.md). Validacao pos-configuracao feita e registrada aqui.

---

## Fechamento (auditoria 2026-12-24)

A ficha já estava `RESOLVIDO` no corpo (`Estado final`, fechamento em 2026-11-29), mas continuava
`NAO_INICIADA` no índice — quem lesse só a ordem acharia que a proteção da `main` estava aberta.

**Estado medido ao vivo agora**, via `gh api repos/.../branches/main/protection`:

| Campo | Valor conferido |
| --- | --- |
| required checks | **14** (eram 10 em 29/11) |
| `strict` | `true` |
| `enforce_admins` | `true` |
| `required_conversation_resolution` | `true` |
| `required_linear_history` | `true` |
| `allow_force_pushes` / `allow_deletions` | `false` / `false` |
| `required_approving_review_count` | `0` (deliberado — um humano, ver `docs/BRANCH_PROTECTION.md`) |
| Rulesets | **0** — proteção é só o branch protection clássico |
| Merge | squash-only (`allow_merge_commit: false`, `allow_rebase_merge: false`) |

### O item que estava pendente foi resolvido

A ficha listava como pendência "decidir se `sicoob-gate` entra no perímetro obrigatório". Ele
**entrou**, junto com três checks que também não estavam na lista de 10: `Gate de ref warnings do
React`, `Contratos das Edge Functions (Deno)` e `Contratos da automação local`.

### O que foi corrigido

`docs/agentes/github-ci.md` afirmava **10** checks obrigatórios. A lista real tem 14. Documento
que subestima o gate faz alguém acreditar que pode mesclar sem um check que na verdade bloqueia.
Corrigido com a data da medição.

### O que NÃO foi verificado

Não forcei um merge com check vermelho para provar o bloqueio na prática: a verificação é a
configuração lida da API, que é a fonte da verdade do GitHub. Uma prova destrutiva desse tipo
sujaria a `main` para confirmar o que a API já afirma.
