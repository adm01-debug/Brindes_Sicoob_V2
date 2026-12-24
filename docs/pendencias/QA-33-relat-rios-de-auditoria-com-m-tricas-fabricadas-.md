# QA-33 — Relatórios de auditoria com métricas fabricadas publicados na URL de produção

- Origem: G. Segurança (gitleaks / CodeQL / audit / dependabot / compliance) (Testes, CI e infraestrutura)
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: P
- Impacto no negocio: qualquer pessoa na internet lê o mapa do banco e números de qualidade falsos com a marca Sicoob.

## Estado real conferido

IMPLEMENTADO em 22/12/2026.

Estado anterior: `public/ci-health.json` era servido em `https://<portal>/ci-health.json`, aberto para
qualquer visitante — trazia cobertura medida, piso dos gates (`25.29%` global / `80%` críticos), contagem de
rotas de smoke e datas. `public/robots.txt` já bloqueava indexação (`Disallow: /`), mas robots não é
controle de acesso: quem tivesse a URL lia o arquivo.

Agora:

| Item | Antes | Agora |
|---|---|---|
| Path do snapshot | `public/ci-health.json` (servido na raiz) | `ci-health.json` na raiz do repo, **fora** de `public/` |
| Consumo | `fetch('/ci-health.json')` — URL pública fixa | `import snapshotUrl from '../../ci-health.json?url'` em `TestDashboard.tsx` |
| Exposição | texto puro em `/ci-health.json` | base64 embutido no chunk `TestDashboard-*.js`, carregado só por `/admin/saude-testes` (dentro de `AdminRoute` + MFA AAL2) |
| `reports/` | já ignorado no `.gitignore:89` | confirmado; nenhum arquivo versionado |

Verificado com `vite build --mode production`: `dist/ci-health.json` **não existe** e o JSON aparece só
embutido no chunk do painel.

## O que falta (auditoria)

nada — decisão registrada: o painel continua existindo (é útil para auditoria), só deixou de ser público.

## O que falta (auditoria)

tirar os arquivos de `public/`, ignorar `reports/` e gerar só como artefato privado.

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

- IMPLEMENTADO (snapshot fora do bundle público, confirmado no build)
