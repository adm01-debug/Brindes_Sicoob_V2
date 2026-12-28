# EDG-54 — Inventário de segredos incompleto e verificador não criado

- Origem: Governança (documentação, segredos, capacidade) (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: integrações quebram por segredo esquecido e só se descobre em produção.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

criar o verificador no CI e preencher a coluna de configuração por ambiente.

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

## Execucao (EDG-54 fechada)

O verificador **ja existia** (`scripts/check-secrets-inventory.mjs`) e **ja rodava
no CI** (`ci.yml:294`). O que faltava era o inventario estar completo — e nao
estava: o script saia **1** em toda run com 3 nomes lidos no codigo e ausentes
da doc.

| Achado | Correcao |
| --- | --- |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM` lidos em `dispatch-notification-queue` (`index.ts:65-67`, `notification-sms.ts`) e nao documentados | 3 linhas na tabela por ambiente, com a funcao, o cron que dispara (`notification-queue-dispatch`, 5 min), o formato aceito no `TWILIO_SMS_FROM` e o efeito da ausencia (canal SMS inerte, app e e-mail seguem) |

Verificado: `node scripts/check-secrets-inventory.mjs` **exit 0** — "53 lidos no
codigo, 70 na tabela. Inventario consistente." (antes: exit 1). `tests/scripts/secrets-inventory.test.ts` **3/3**.

Prova negativa: removendo a linha do `TWILIO_ACCOUNT_SID` => exit **1** e os 3 nomes
voltam na lista de nao documentados. Restaurado => exit 0.

Nao verificado: se os tres valores existem de fato no ambiente das Edge Functions —
exige leitura no dashboard (sem credencial nesta sessao). Fica como **NAO VERIFICADO**
na coluna de configuracao, igual aos demais.
