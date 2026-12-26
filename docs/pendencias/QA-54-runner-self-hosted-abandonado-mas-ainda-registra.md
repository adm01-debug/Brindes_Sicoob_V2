# QA-54 — Runner self-hosted abandonado, mas ainda registrado no repositório

- Origem: K. Infra (`infra/`, `infrastructure/`) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: um servidor com acesso total ao Docker continua ligado ao repositório privado sem uso.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

remover os runners, derrubar a stack no Portainer e apagar (ou documentar) o diretório.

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

- **PRONTO no que depende do repositorio; o resto e acao de infraestrutura do dono (registrada).**

O risco real ja foi eliminado: `grep -rn "self-hosted" .github/workflows/` -> **nenhum resultado**. Todos os
jobs rodam em `ubuntu-latest` / `ubuntu-24.04`. Nenhuma PR de fork consegue mais desviar um job para o VPS.

O diretorio `infrastructure/github-runner/` **fica**, e o `README.md` explica por que: guarda o compose do que
existiu como registro do risco concreto — ele montava `/var/run/docker.sock` e registrava com label
`self-hosted`, num repositorio publico com `allow_forking: true`. Apagar o registro apagaria a memoria de por
que nao se faz isso de novo.

Falta, fora do repositorio (`README.md:17-19`):
1. Settings -> Actions -> Runners: remover os `vps-runner-*` (1 online e 2 offline na auditoria de 29/11).
2. Portainer -> Stacks: remover a stack `github-runner`.

Essas duas eu nao executo: Settings do GitHub e Portainer sao acesso de dono, e a regra e que acao de
infraestrutura vai para voce. A parte que impedia exploracao ja esta feita.
