# FE-182 — Criptografia de PII no cliente órfã (e com segredo público)

- Origem: 18. Feature flags e variáveis de ambiente (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a lacuna de auditoria P2 continua aberta.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

decidir onde proteger PII (no servidor, com pgsodium ou Vault). Não ligar como está.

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

- **PRONTO (23/12/2026).** O codigo de criptografia de PII no cliente **foi removido**, e o segredo publico
  deixou de existir junto. Nao ha nada para "decidir onde proteger": a protecao ficou no servidor.

Medicoes desta sessao:

| Verificacao | Resultado |
|---|---|
| `grep -rn "crypto.subtle\|AES-GCM\|encryptPII"` em `src/` | **0** |
| `grep -rn "VITE_[A-Z_]*\(SECRET\|PRIVATE\|PASSWORD\|CRYPT\)"` em `src/` e `.env.example` | **0** |
| Variaveis `VITE_` presentes | so `VITE_VAPID_PUBLIC_KEY` (chave publica por design), `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Criptografia de PII no servidor | Vault/pgsodium em uso — `20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql`, `20261218240000_var102_crons_watchers_e_filas.sql`, `20261231180000_edg18_fila_de_eventos_e_enriquecimento.sql` |
| Telemetria sem PII | `src/lib/sentry.ts:58` — `sendDefaultPii: false` |

A regra que evita a recaida esta registrada explicitamente: a auditoria dizia "Nao ligar como esta". E foi o
que aconteceu — em vez de ligar cripto de cliente (onde a chave e publica por definicao e a criptografia nao
protege de ninguem), a PII passou a ser cifrada no banco. O `grep` acima e a garantia de que o codigo antigo
nao voltou.

Observacao de honestidade: os hits de "pii" em `src/` sao comentarios dizendo que o dado **nao** carrega PII
(`DevAccessDeniedPage.tsx:212`, `dev-route-telemetry.ts:4`) — o oposto do que a ficha temia.
