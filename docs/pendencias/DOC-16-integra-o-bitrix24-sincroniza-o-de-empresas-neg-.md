# DOC-16 — Integração Bitrix24 (sincronização de empresas/negócios) sem interface nem agendamento

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o CRM não recebe nem envia clientes automaticamente, ao contrário do que os documentos prometem.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decisão de escopo; se mantido, interface e agendamento, OAuth2 e `crm.item.get`; se não, remover função e documentação.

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

- PRONTO (23/12/2026). **Obsoleto por substituicao, nao por descarte.**

A ficha nasceu apontando para uma edge do Bitrix24 que **nao existe mais**. A substituicao foi
concluida por outro agente e conferida agora, byte a byte:

| Verificacao | Resultado |
|---|---|
| Edge functions com `bitrix` no nome | **0** (`ls supabase/functions/`) |
| `sync-quote-bitrix` / `bitrix-sync` em `supabase/functions/` | **0** |
| URL `*.bitrix24.*` em `src/`, `supabase/`, `scripts/` | **0** |
| Variavel de ambiente `BITRIX*` no codigo | **0** (unica mencao: `edg13.fonte-crm.test.ts`, que testa a
  classificacao de origem historica `BITRIX24` — migracao de dado, nao dependencia) |
| `bitrix` em `supabase/config.toml` | **0** |

O equivalente nativo, conectado e em uso:

- `src/services/crmDealsService.ts:2` — "Negocios do CRM nativo (`crm_deals`) — substitui a edge `bitrix-sync`".
- `src/services/quoteCrmSync.ts:6` — "Substituiu a edge `sync-quote-bitrix` (Bitrix24)".
- `src/lib/crm-db.ts:5` — "Substitui completamente o acesso a `bitrix_clients`".
- `src/components/quotes/QuoteCrmBadge.tsx`, `src/components/admin/connections/CrmTab.tsx` — UI de conexao/estado.

Os 17 arquivos de `src/` que ainda contem a palavra "bitrix" sao nomes de coluna legados
(`bitrix_product_id`, `bitrix_id`, `legacy_bitrix_seller_id`) e comentarios historicos apontando a
substituicao. Nenhum deles executa chamada externa.

Nenhuma funcionalidade se perdeu: o que a ficha pedia (empresas e negocios sincronizando com o CRM)
hoje acontece dentro do proprio sistema, via `crm_deals` + `seller_crm_map`.
