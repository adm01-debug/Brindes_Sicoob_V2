# PLC-03 — Publicação em produção sem gate de CI e "quem é produção" indefinido

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P1 | Esforco: P
- Impacto no negocio: a equipe pode estar olhando ou divulgando o endereço de outro produto, e o código entra no ar sem validação.

## Estado real conferido

PARCIAL - publicador DEFINIDO: README.md:321-329 e docs/DEPLOYMENT.md:12-23 identificam Vercel como publicador oficial e o papel residual do Lovable. PROPOSTA de condicionar deploy ao CI segue em aberto, mas a definicao de ambiente de producao NAO falta.

## O que falta (auditoria)

apenas condicionar o build da Vercel ao status do commit (gate CI) - decisao de publicador ja registrada; README/DEPLOYMENT ja corrigidos.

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

## Reauditoria 2026-12-24

A ficha deixava **um** item aberto: "condicionar o build da Vercel ao status do commit". Ele foi
fechado por **QA-40**, na mesma serie de trabalho.

O que existe agora, em camadas, do mais barato ao mais seguro:

1. **Pré-voo obrigatório** — `pipeline-entrega.yml`, job `dry-run`, roda em todo PR: allowlist de
   funções × `verify_jwt`, manifesto de runtime, `apply-sicoob-migrations --check` (drift de
   migration) e build com paridade de CSP. `strict: true` na proteção da `main` faz o PR esperar.
2. **Gate de branch** — `vercel.json` → `git.deploymentEnabled` é a allowlist de branches que a
   Vercel **não** constrói. Se ela some ou sai errada, o build da Vercel acontece e nada quebra —
   falha silenciosa. Por isso ganhou lint: `scripts/check-vercel-deployment-gate.mjs` (5 regras,
   `vercel-deployment-gate` em `checkers.mjs`, severidade alta, rodando no `ci.yml`).
3. **Publicação manual e deliberada** — o job `entrega` só aceita `refs/heads/main` e exige a
   palavra literal `ENTREGAR`; aplica migrations **antes** das funções e roda sonda pós-deploy.

O caminho está descrito para quem opera em `docs/RUNBOOKS/ENTREGA.md`.

### O que continua fora do repositório

A Vercel publica a `main` **sem esperar o CI** — o próprio `docs/DEPLOYMENT.md` diz isso, e inverter
essa ordem é configuração da conta Vercel (projeto `brindes-sicoob-v2`, team `juca1`), fora deste
repositório. O repositório compensa com as três camadas acima: quem barra o código ruim é o **pré-voo
no PR**, antes do merge, não a Vercel depois dele.

Se algum dia for possível exigir "deploy só de commit verde" na conta, o lugar da mudança é a
integração Git da Vercel, não o repositório.
