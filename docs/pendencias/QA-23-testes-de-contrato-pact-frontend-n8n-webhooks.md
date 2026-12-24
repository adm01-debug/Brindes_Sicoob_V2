# QA-23 — Testes de contrato Pact (frontend ↔ n8n/webhooks)

- Origem: C. Testes de contrato (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: uma mudança no formato do webhook do n8n ou do Bitrix quebra a sincronização de orçamentos em produção sem aviso.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

tudo o que o documento planeja (dependência, broker, testes de consumer e provider, step no CI).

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

O plano em `docs/testing/CONTRACT_TESTS_PACT.md` nunca foi executado. A auditoria concluiu que
**não deve ser**: o consumidor é um workflow n8n, que não roda teste, não gera `pact.json` e não
publica em broker. Pact com um único lado é um `.json` decorado com infraestrutura.

O que o negócio precisa é menor e mais forte: **mudar o formato de entrega tem de quebrar o teste**.

### O que foi feito

| Entrega | Arquivo |
| --- | --- |
| Contrato fixo do envelope (`event`, `timestamp`, `data`) e dos 6 cabeçalhos públicos | `tests/contracts/webhookEntregaPublica.test.ts` |
| Decisão registrada, com comparação Pact × contrato fixo | `docs/testing/CONTRACT_TESTS_PACT.md` § Decisão |

### O buraco real que existia

`dispatch-policy.test.ts` já testava esse código, mas de forma **interna**: chama
`buildDeliveryBody` e compara com o retorno de `buildDeliveryBody`. Renomear `data` para `payload`
mantém aquele teste verde e quebra todo n8n do ecossistema.

**Prova por mutação** — troquei `data:` por `payload:` em `dispatch-policy.ts:98`:

```
npx vitest run tests/contracts/webhookEntregaPublica.test.ts
→ Tests  2 failed | 5 passed (7)
```

O contrato novo pega; os 4 testes antigos de corpo continuaram verdes. Arquivo restaurado, `git diff`
vazio.

### Evidência

```
npx vitest run tests/contracts/  → 18/18 em 2 arquivos
```

O CI roda `npm test` = `vitest run`, que varre `tests/` inteiro — o contrato entra sem step novo.

### O que NÃO foi verificado

O contrato afirma o que **o n8n lê hoje**, mas nenhum workflow n8n real foi executado contra ele
nesta sessão. A prova é a leitura do código do dispatcher e dos testes de assinatura HMAC, não uma
entrega recebida do outro lado.
