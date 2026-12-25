# EDG-14 — Segredos cadastráveis na UI que nenhuma função usa

**Status:** PRONTO
**Prioridade:** P3
**Camada:** edge function `secrets-manager`

## Auditoria original

"administrador preenche credenciais que não fazem nada e acredita que a
integração está configurada". Ação pedida: remover da allowlist/UI ou ligar a um
consumidor real.

## Estado real conferido

Todos os nomes da allowlist têm consumidor real. Nenhum é decorativo.

Contagem de arquivos consumidores, excluindo o próprio `secrets-manager`, o
espelho da UI (`secretWhitelist.ts`) e a aba de validação
(`KeysValidationTab.tsx`):

| Segredo | Consumidores |
| --- | --- |
| `EXTERNAL_PROMOBRIND_URL` | 14 |
| `EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY` | 13 |
| `EXTERNAL_PROMOBRIND_ANON_KEY` | 9 |
| `EXTERNAL_CRM_URL` | 15 |
| `EXTERNAL_CRM_SERVICE_ROLE_KEY` | 13 |
| `EXTERNAL_CRM_ANON_KEY` | 12 |
| `N8N_BASE_URL` | 5 |
| `N8N_API_KEY` | 6 |
| `MCP_SHARED_SECRET` | 2 |
| `GITHUB_TOKEN` | 6 |
| `GITHUB_REPO` | 5 |
| `GITHUB_DEFAULT_BRANCH` | 4 |
| prefixo `OUTBOUND_WEBHOOK_SECRET_` | 3 |
| prefixo `INBOUND_WEBHOOK_HMAC_` | 2 |

Os dois prefixos (não nomes fixos) são o desenho correto para webhooks por
tenant: cada destino tem seu segredo próprio, e o sufixo é validado pelo
consumidor.

## Verificação

Varredura por nome em `supabase/functions`, `src` e `scripts`, excluindo os três
arquivos que apenas listam os nomes. Nenhuma remoção necessária.
