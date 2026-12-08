# 📉 Metas de Nível de Serviço (SLO)

Este documento define os Service Level Objectives (SLOs) para a plataforma **Promo Gifts / Sicoob**.

## 0. O que esta medido hoje (verificado em 2026-12-06)

Antes de ler as metas abaixo, saiba o que existe de medicao real:

| SLO | Existe medicao? | Onde |
|---|---|---|
| 2. Performance / UI (LCP, INP, CLS, TTFB) | **sim** | `telemetry_events` (`event_type = 'web_vitals'`, ~1.000 amostras/mês). Painel: Admin → Telemetria → *Níveis de serviço medidos* (`ServiceLevelsCard`, hook `useServiceLevels`). Mostra p75/p95 e classifica contra a meta; com menos de 10 amostras diz "sem amostra suficiente" em vez de "bom" |
| 1. Disponibilidade (uptime das edges) | **não** | `webhook_delivery_metrics` está com 0 linhas; `edge_logs` não existe neste projeto |
| 2. Performance / API (p95 < 400ms por edge function) | **parcial** | `query_telemetry` (65k linhas) via `get_query_telemetry_p95`, mas é SQL, não edge function |
| 3. Integridade de preço na conversão | **não** | sem rotina de comparação automatizada rodando |
| 4. Tempo de resposta a incidente | **parcial** | `bot_detection_log` (28 linhas) e `login_attempts` existem, mas não há cálculo do intervalo detecção→mitigação |

Consequência prática: **uptime e error budget não têm número** — qualquer percentual afirmado aqui seria inventado. A lacuna está registrada como DOC-33 no índice de lacunas.

Medição de 30 dias apurada agora (p75 / p95): LCP 5.344 / 5.868 ms · INP 112 / 1.340 ms · TTFB 178 / 433 ms · CLS 0 / 0 ms (n = 12 / 19 / 958 / 19).
LCP está **acima** da meta de 2,5 s na mediana medida — não é hipótese, é o painel mostrando "acima da meta".

## 1. Disponibilidade (Uptime)

*   **Meta**: 99.9% de uptime mensal.
*   **Janela de Erro Mensal**: ~43 minutos.
*   **SLI (Service Level Indicator)**: Porcentagem de requisições bem-sucedidas (status < 500) nas Edge Functions e Dashboard.

## 2. Performance (Latência)

*   **Dashboard / UI**:
    *   LCP (Largest Contentful Paint) < 2.5s em 90% das sessões.
    *   INP (Interaction to Next Paint) < 200ms em 95% das sessões.
*   **API / Edge Functions**:
    *   95% das requisições respondidas em < 400ms.
    *   Sincronização com Bitrix24 concluída em < 5s (assíncrona).

## 3. Integridade de Dados

*   **Meta**: 0% de divergência de preços em orçamentos convertidos.
*   **SLI**: Comparação automatizada entre `quote_items.unit_price` e `order_items.unit_price` no momento da conversão.

## 4. Segurança

*   **Meta**: Tempo de resposta a incidentes críticos (P0) < 4h.
*   **SLI**: Timestamp da detecção automática (bot_detection_log) vs timestamp da ação mitigatória.
