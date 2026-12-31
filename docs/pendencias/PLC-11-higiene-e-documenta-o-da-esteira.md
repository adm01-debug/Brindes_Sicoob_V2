# PLC-11 — Higiene e documentação da esteira

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a documentação descreve um estado de três semanas atrás e confunde quem opera.

## Estado real conferido

Cinco de seis itens da auditoria **já estavam feitos**, cada um por outra ficha:
runbook de CI vermelha (`docs/RUNBOOKS/CI_VERMELHA.md`, QA-47), `reports/` ignorado
no `.gitignore` com zero arquivo rastreado desse diretório, notificação de falha
(QA-43 + PLC-10). O que faltava de verdade:

1. **Dois templates de PR.** `.github/PULL_REQUEST_TEMPLATE.md` e
   `.github/pull_request_template.md` com o mesmo conteúdo — divergência de 4 linhas
   no rodapé. Em checkout case-insensitive (Windows) o Git resolve o minúsculo
   primeiro, então metade da equipe não via o rodapé. Ficou **um** arquivo, o
   minúsculo, com o rodapé preservado.
2. **`pre-push` pesado.** Rodava `typecheck` completo + `lint` completo + a suíte
   inteira (987 arquivos) a cada push, inclusive para mudança de documentação. O
   que decide merge é a CI; o hook agora roda só os dois baselines, que levam
   segundos e continuam pegando regressão de tipo e de lint.
3. **`docs/CI_CD.md` com estado de 22/09/2026.** Dizia que o orçamento do Actions
   bloqueava a execução remota e que não havia entrega em produção comprovada —
   ambos deixaram de ser verdade. Documentava 10 de 25 workflows. Reescreita com as
   **8 rotinas agendadas** (cron, o que cada uma vigia) e os **7 workflows sob
   demanda**, tudo extraído dos arquivos reais.
4. **`pre-push` e `commit-msg` sem bit de execução.** `git update-index --chmod=+x`;
   no checkout Windows os hooks não rodavam por faltar permissão.

## O que falta (auditoria)

unificar o template, atualizar os documentos, ignorar `reports/`, aliviar o pre-push, escrever o runbook e registrar os 30 dias verdes.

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

## Verificado

```
node scripts/check-typecheck-baseline.mjs -> 0 atual / 0 baseline, sem regressão
node scripts/check-eslint-baseline.mjs    -> 4 erros globais (herdados), 0 nos 18 arquivos alterados
ls .github/*emplate*                      -> 1 arquivo
git ls-files reports/                     -> 0
```

Cada uma das 8 linhas de cron do `CI_CD.md` foi conferida contra o workflow real
(script de comparação `docs x .github/workflows`): 8/8 batem.

**NÃO VERIFICADO:** o tempo economizado no `pre-push` não foi cronometrado num
push real — os dois baselines rodam em segundos localmente, mas a medição end-to-end
de um `git push` não foi feita.

## Estado final

- PRONTO
