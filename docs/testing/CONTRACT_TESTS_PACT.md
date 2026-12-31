# 🤝 Testes de Contrato: Pact (Consumer-Driven Contracts)

> **Estado: substituído por um contrato fixo, sem Pact.** Ver a seção
> "Decisão" no fim. O plano abaixo fica como registro histórico.


Este documento detalha o plano para implementar testes de contrato entre o frontend/app e os webhooks do n8n, garantindo que mudanças em um não quebrem o outro.

## Objetivo
Evitar erros de "schema mismatch" onde o n8n muda o formato do JSON enviado e o frontend para de processar corretamente.

## Ferramenta
**Pact.io** (pact-js).

## Arquitetura Proposta

1. **Consumer (Frontend)**: 
   - Define as expectativas (ex: "espero que o webhook de sync envie `deal_id`, `status` e `items`").
   - Gera um arquivo `pact.json` durante os testes unitários.
   - Publica o pact em um **Pact Broker** (ex: PactFlow).

2. **Provider (n8n/Edge)**:
   - Lê o pact do Broker.
   - Verifica se a sua implementação atende às expectativas do Consumer.
   - Se falhar, o deploy é bloqueado.

## Exemplo de Teste (Roadmap)

```typescript
import { PactV3 } from '@pact-foundation/pact';

const provider = new PactV3({
  consumer: 'PromoGiftsApp',
  provider: 'N8N-Sync-Webhook',
});

it('deve processar corretamente o payload de sync de orçamento', async () => {
  provider
    .given('um orçamento atualizado no Bitrix')
    .uponReceiving('um webhook de sincronização')
    .withRequest({
      method: 'POST',
      path: '/webhook/sync',
    })
    .willRespondWith({
      status: 200,
      body: {
        success: true,
        quote_id: Matchers.uuid(),
        status: Matchers.regex('approved|rejected', 'approved'),
      },
    });

  await provider.executeTest(async (mockServer) => {
    const result = await callSyncWebhook(mockServer.url);
    expect(result.success).toBe(true);
  });
});
```

## Próximos Passos
1. Instalar `@pact-foundation/pact` como devDependency.
2. Configurar Pact Broker (docker-compose ou cloud).
3. Adicionar step `test:contract` no `ci.yml`.

---

## Decisão (2026-12-24) — por que não usar Pact

O plano acima nunca foi executado, e a auditoria (QA-23) concluiu que **não deve ser**.

Pact resolve o problema de *dois times que se comunicam por contrato negociado*. Aqui o consumidor
é um workflow n8n — que não roda teste, não gera `pact.json` e não publica no broker. Um Pact
Broker com um único lado é só um `.json` decorado com infraestrutura.

O que o negócio precisa é menor e mais forte: **se alguém mudar o formato da entrega, o teste
quebra**. Isso é um contrato fixo, sem broker.

| Aspecto | Pact | O que foi feito |
| --- | --- | --- |
| Consumer | roda teste e gera pacto | n8n não roda teste |
| Broker | obrigatório | desnecessário |
| Cobertura | envelope negociado | envelope escrito à mão, como o consumidor lê |

Implementação: `tests/contracts/webhookEntregaPublica.test.ts` — 7 testes que afirmam o envelope
**literal** (`event`, `timestamp`, `data`) e os 6 cabeçalhos públicos. Roda em `npx vitest run
tests/contracts/` e no job de contrato do CI.

### A diferença que importa

`supabase/functions/webhook-dispatcher/dispatch-policy.test.ts` já testava esse código, mas de
forma **interna**: chama `buildDeliveryBody` e compara com o que `buildDeliveryBody` devolve. Renomear
`data` para `payload` mantém aquele teste verde e quebra todo n8n do ecossistema.

Verificado por mutação: trocar `data:` por `payload:` em `dispatch-policy.ts:98` derruba **2 dos 7**
testes do contrato novo e **zero** dos antigos.

### Quando revisar

Se o n8n algum dia ganhar testes próprios e houver mais de um consumidor evoluindo o envelope de
forma independente, Pact volta a ser a ferramenta certa. Hoje não é o caso.
