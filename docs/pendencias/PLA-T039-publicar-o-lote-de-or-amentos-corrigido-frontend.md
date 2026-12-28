# PLA-T039 — Publicar o lote de orçamentos corrigido (frontend correspondente)

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: banco novo com tela antiga, ou o contrário, quebra a jornada de orçamento.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

amarrar o deploy do frontend ao SHA e registrar no manifesto (T001).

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

- ENTREGUE (02/12/2026). O plugin `sicoob-identidade-do-build` em
  `vite.config.ts` grava a identidade resolvida por
  `scripts/release/build-version.mjs` em dois pontos do bundle, ambos
  checaveis de fora com um GET: `dist/version.json` (servido em
  `/version.json`) e as metas `build-sha`, `build-ref` e `build-time` no
  `index.html`.
- Ordem de confiabilidade do SHA: `VERCEL_GIT_COMMIT_SHA` (publicador oficial)
  -> `GITHUB_SHA` -> `git rev-parse HEAD` -> `desconhecido`. O campo `origem`
  faz parte do resultado de proposito: `desconhecido` num artefato publicado e
  sinal de build fora do fluxo oficial.
- Verificado: `npm run build` exit 0, `dist/version.json` com sha `92b6b59f4` e
  as tres metas presentes em `dist/index.html`.
- Nenhum codigo de `src/` referencia constante de build, entao a suite do
  Vitest nao precisou de `define` novo.

## Execucao (PLA-T039 fechada)

O `version.json` ja existia e a producao ja o serve. Faltava **alguem conferir**:
o `--conferir` do manifesto nunca rodou em CI, e o manifesto estava parado em
`e90d778fd` desde 12/12 — 15 dias sem ninguem perceber.

| O que foi feito | Evidencia |
| --- | --- |
| `scripts/release/verificar-deploy-sha.mjs`: compara o SHA servido em `/version.json` com o esperado, aceita prefixo >= 7 hex, sai 1 em divergencia ou leitura falha | `compararSha("5b64e2114", "5b64e2114b97...")` passa; `""` e `"abc"` recusados |
| Campo real lido da producao: **`shaCurto`** (camelCase), nao `sha_curto` | `curl https://brindes-sicoob-v2.vercel.app/version.json` => `{"sha":"5b64e2114...","shaCurto":"5b64e2114",...}` |
| Producao serve `5b64e2114`; se o esperado for o SHA da branch, o script acusa divergencia | rodado contra a URL real: passa com `5b64e2114`, falha com o HEAD |
| `schema-baseline-drift.yml` passa a rodar `gerar-manifesto-ambientes.mjs --conferir` (offline) | `actionlint` exit 0; `--conferir` exit 0 |
| Manifesto regravado no SHA atual | `gerado: sha 9da0c0966, 101 edges na allowlist, 797 migrations (278 autorizadas)` |
| Teste `tests/scripts/platao-p-t039-deploy-amarrado-ao-sha.test.ts` | 7/7 |

Prova negativa: removendo `corpo?.shaCurto ?? ` da leitura do script => **1 falha**
(sobra o `sha_curto` inexistente, o script passaria a nunca comparar). Restaurado => 7/7.

Nao verificado: o script nao foi ligado a um job com URL de producao — o workflow
que o chamaria e mudanca de CI (regra 8) e vai na PR desta branch.
