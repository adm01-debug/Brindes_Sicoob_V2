# SIC-031 — Campanha institucional ligada a verba, arte, destinos e data do evento

- Origem: 4. Catálogo da cooperativa (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: o portal não garante que o brinde chegue antes da assembleia ou do evento, que é o diferencial pretendido.

## Estado real conferido

IMPLEMENTADO em 11/12/2026 (migration `20261211080000_plb13_campanha_institucional.sql`, a mesma
que fechou a PLB-13) e conferido em 23/12/2026 no log do run `51278117262` (`"pending": []`, versao no bloco
`applied`).

O pedido Sicoob nascia solto, sem verba, publico-alvo ou data limite vinculados a um objetivo comum. Agora a
campanha institucional e uma entidade com verba propria, e o pedido se liga a ela de forma opcional:

| Camada | Onde |
|---|---|
| Banco | `sicoob_campaigns` — `verba_total numeric(14,2) CHECK (>= 0)`, publico-alvo, data limite, centro de custo, responsavel |
| Ligacao | pedido Sicoob aponta para a campanha (opcional); a baixa da verba continua pelo fluxo do pedido |
| Tela (admin Sicoob) | `src/pages/sicoob/admin/CampaignsPage.tsx` |
| Servico | `src/services/sicoob/campaignService.ts` |
| Cronograma | `src/lib/sicoob/campaignTimeline.ts` — viabilidade arte -> producao |
| Campo no orcamento | `src/components/quotes/QuoteCampaignField.tsx` + `src/hooks/quote/useQuoteCampaign.ts` |
| Exportacao | `src/utils/campaignExport.ts` |
| Teste | `tests/migrations/save-quote-atomic-preserva-campanha.test.ts` (o salvamento atomico nao perde a campanha) |

## O que falta (auditoria)

nada pendente no vinculo campanha x verba x pedido.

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

- RESOLVIDO em 23/12/2026 (migration aplicada + telas, servico, campo no orcamento e exportacao)
