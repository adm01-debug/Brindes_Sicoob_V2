# ADM-25 — n8n: credenciais de API configuráveis, sem consumidor

- Origem: Conexões (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: baixo; a credencial é guardada e testada à toa.

## Estado real conferido

**RESOLVIDO — o consumidor existe e faz ping real.** A premissa da ficha ("nenhuma edge consome essas credenciais")
está errada; ela foi escrita olhando só as edges de *disparo*, não a de *teste*.

| Peça | Onde |
| --- | --- |
| Credenciais | `N8nTab.tsx` grava `N8N_BASE_URL` e `N8N_API_KEY` em `integration_credentials` via `SecretField` |
| Consumidor | `supabase/functions/_shared/connection-test-runner.ts:414,416` — `getCredential("N8N_BASE_URL")` / `getCredential("N8N_API_KEY")`, leitura DB-first com env de reserva (`:5`) |
| Efeito | `pingN8n()` (`:174-192`) chama `GET {baseUrl}/healthz` com header `X-N8N-API-KEY` e devolve `ok`, `status` e `latency_ms` |
| Por que importa | sem o ping, a tela mostraria verde por otimismo. É o mesmo defeito que a EDG-48 documentou no caso `mcp` (comentário em `:195`: "a tela mostrava verde mesmo com o `mcp-server` fora do ar") |

**Decisão de escopo registrada:** as credenciais foram mantidas com o consumidor de teste. O uso de **disparo** de
workflow (chamar `POST /webhook/...` a partir de um evento do sistema) continua fora — não existe evento de n8n
demandado hoje, e criar integração sem demanda violaria a regra do dono. Se surgir, o caminho já está pronto: as
credenciais já são legíveis pela mesma função `getCredential`.

## O que falta (auditoria)

Nada no teste de conexão. Disparo de workflow por evento fica para quando houver demanda real.

## Camadas afetadas

- src/components/admin/connections/N8nTab.tsx, supabase/functions/_shared/connection-test-runner.ts:174-192,405-416, supabase/functions/_shared/credentials.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
