# EDG-46 — `system-healthcheck` com resultado fixo

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: painel mostra "saudável" mesmo com login ou integrações fora.

## Estado real conferido

**RESOLVIDO.** O healthcheck consulta cada serviço e deriva o status da resposta:

| Serviço | Linha | Como decide |
| --- | --- | --- |
| `auth` | `system-healthcheck/index.ts:72` | `authRes.ok ? 'healthy' : 'unhealthy'` |
| `bridge_external` | `:94` | idem, sobre a resposta do bridge externo |
| `bridge_crm` | `:114` | idem, sobre o bridge de CRM |

Não existe `status: 'healthy'` literal: o estado vem da resposta real de cada dependência. Um `ok: true` fixo teria
deixado a tela verde com o serviço fora do ar — exatamente o defeito que a ficha descrevia.

## O que falta (auditoria)

Nada. Cada serviço tem status derivado de chamada real.

## Camadas afetadas

- supabase/functions/system-healthcheck/index.ts:72,94,114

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
