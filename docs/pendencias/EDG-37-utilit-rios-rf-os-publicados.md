# EDG-37 — Utilitários órfãos publicados

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: superfície de ataque e vagas consumidas sem retorno.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

despublicar os quatro; trocar o provedor de geolocalização de `validate-access`.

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

- **PRONTO (23/12/2026).** O item de geolocalizacao foi resolvido; o resto nao era orfao de verdade.

**Provedor trocado:** `supabase/functions/validate-access/index.ts:26` registra a troca —
"ipwho.is: HTTPS e gratuito para qualquer uso. O ip-api.com era HTTP e ...". `get-visitor-info` tambem:
`index.ts:38` chama `https://ipwho.is/{ip}?fields=success,city,country_code`. O comentario PLC-38 em `:14`
cita `ip-api.com`, mas e **historico** que explica por que a rota ganhou rate limit — o fetch real e ipwho.is.

**Nada era utilitario orfao.** O `get-visitor-info` que a auditoria imaginava solto tem tres consumidores no
front:

| Consumidor | Onde |
|---|---|
| `src/lib/visitorInfo.ts:26` | `supabase.functions.invoke('get-visitor-info')` |
| `src/hooks/useIPValidation.ts:66` | restricao por IP |
| `src/hooks/useGeoBlocking.ts:27` | geo-bloqueio por pais |
| `src/hooks/useAllowedIPs.ts:23` | allowlist de IP |

**Metodo para dizer que nao ha orfao:** listei as 80+ funcoes de `supabase/functions/` e cruzei com `src/`.
As 30 sem chamador no front sao **workers de cron e webhook**, chamados pelo banco e por terceiros — nao
orfas. E o gate `check:edge-allowlist` (rodado nesta sessao, PASS) ja cobre o caso inverso: funcao chamada
pelo produto mas fora da allowlist de publicacao.
