# QA-45 — Templates e CODEOWNERS com referências quebradas

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: bugs reportados vão parar em outro repositório.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

unificar o template, corrigir as URLs, criar a label e limpar o CODEOWNERS.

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

- **PRONTO (23/12/2026).** Conferido item por item; nada esta quebrado hoje.

| Item da auditoria | Estado | Evidencia |
|---|---|---|
| Unificar o template | FEITO | Existe **um** `pull_request_template.md` e tres formularios de issue (`bug_report.yml`, `feature_request.yml`, `config.yml`) — estruturas diferentes de proposito, formularios nao sao template de PR |
| Corrigir as URLs | FEITO | `.github/CODEOWNERS:2` aponta para `.../managing-your-repositories-settings-and-security/customizing-your-repository/about-code-owners` (URL vigente) |
| Criar a label | FEITO | Templates usam so `bug` e `enhancement`; `gh label list` devolve as duas (`bug #d73a4a`, `enhancement #a2eeef`) |
| Limpar o CODEOWNERS | FEITO | 770 bytes, padrao valido (por arquivo/glob + usuario), com 4 areas criticas protegidas: `.github/`, `supabase/migrations/`, `supabase/functions/`, `package.json` |

Referencias: `gh label list` executado nesta sessao; `head -12 .github/pull_request_template.md` mostra o
template em uso.
