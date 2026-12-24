# PLC-57 — Capacidade física da embalagem do kit não validada

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: M
- Impacto no negocio: um kit vendido pode não caber na caixa, gerando retrabalho e atraso na entrega.

## Estado real conferido

IMPLEMENTADO pela SIC-090 (mesma lacuna, resolvida no servidor do orçamento do kit).

- Já implementado pela **SIC-090** (`docs/pendencias/SIC-090-capacidade-f-sica-da-embalagem-do-kit.md`),
  entregue na migration `supabase/migrations/20261224150000_sic090_capacidade_fisica_no_orcamento.sql`:

  - `sicoob_conferir_caixa_do_kit` — calcula volume da caixa, volume dos itens com fator de
    empacotamento 0,75, ocupação percentual e peso total; devolve veredito e motivo.
  - `sicoob_registrar_conferencia_fisica_do_kit` — grava a conferência no orçamento
    (`kit_caixa_volume_cm3`, `kit_ocupacao_percent`, `kit_peso_total_g`, `kit_conferencia_fisica`,
    `kit_conferencia_motivo`) e é chamada dentro de `sicoob_create_kit_quote`: a cotação do kit
    **não** grava sem passar pela conferência.
  - Dado físico faltando → o orçamento nasce como `revisao_tecnica` com motivo escrito; nunca
    "provavelmente cabe".
  - `src/components/quotes/KitPhysicalReviewBanner.tsx` mostra o estado de revisão técnica na tela
    do orçamento.
  - O cálculo no navegador continua em `src/lib/kit-builder/volume-calculator.ts`.


## O que falta (auditoria)

modelo de capacidade e geometria, regra para dado desconhecido e validação no servidor.

Coberto integralmente pela SIC-090.

## Camadas afetadas

- `supabase/migrations/20261224150000_sic090_capacidade_fisica_no_orcamento.sql`
- `src/components/quotes/KitPhysicalReviewBanner.tsx`
- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- [x] Modelo de capacidade e geometria
- [x] [x] Regra para dado desconhecido
- [x] [x] Validação no servidor
- 

## NÃO VERIFICADO

- A migration da SIC-090 ainda não foi aplicada em produção (sem credencial nesta sessão);
  a conferência física não foi exercitada contra banco real.

## Estado final

- PRONTO — mesma entrega da SIC-090.
