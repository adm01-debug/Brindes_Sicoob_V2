# 📉 Metas de Nível de Serviço (SLO)

Este documento define os Service Level Objectives (SLOs) para a plataforma **Promo Gifts / Sicoob**.

## 0. O que esta medido hoje (verificado em 2026-12-06)

Antes de ler as metas abaixo, saiba o que existe de medicao real:

| SLO | Existe medicao? | Onde |
|---|---|---|
| 2. Performance / UI (LCP, INP, CLS, TTFB) | **sim** | `telemetry_events` (`event_type = 'web_vitals'`, ~1.000 amostras/mês). Painel: Admin → Telemetria → *Níveis de serviço medidos* (`ServiceLevelsCard`, hook `useServiceLevels`). Mostra p75/p95 e classifica contra a meta; com menos de 10 amostras diz "sem amostra suficiente" em vez de "bom" |
| 1. Disponibilidade (uptime das edges) | **não** | `webhook_delivery_metrics` está com 0 linhas; `edge_logs` não existe neste projeto |
| 2. Performance / API (p95 < 400ms por edge function) | **parcial** | `query_telemetry` (65k linhas) via `get_query_telemetry_p95`, mas é SQL, não edge function |
| 3. Integridade de preço na conversão | **mecanismo sim, número não** | `private.quote_price_attestations` + RPC `register_quote_price_attestation` + 3 triggers `zzz_guard_quote_*_price_attestation` recusam escrita em `quotes`/`quote_items`/`quote_item_personalizations` sem atestação consumida. `quotes` e `quote_items` estão com 0 linhas ⇒ 0% de divergência não pode ser afirmado |
| 4. Tempo de resposta a incidente | **parcial (cobertura medida)** | Painel Admin → Telemetria → *Segurança medida (SLO 4)* (`SecurityLevelsCard`, hook `useSecurityLevels`) lê `bot_detection_log` + `login_attempts` dos últimos 30 dias: detecções, bloqueios, IPs reincidentes sem bloqueio, taxa de falha de login. **O intervalo detecção→mitigação continua não medido**: o log tem o instante do bloqueio, mas não o da primeira detecção do IP (ver §4) |

Consequência prática: **uptime e error budget não têm número** — qualquer percentual afirmado aqui seria inventado. A lacuna está registrada como DOC-33 no índice de lacunas.

Medição de 30 dias apurada agora (p75 / p95): LCP 5.344 / 5.868 ms · INP 112 / 1.340 ms · TTFB 178 / 433 ms · CLS 0 / 0 ms (n = 12 / 19 / 958 / 19).
LCP está **acima** da meta de 2,5 s na mediana medida — não é hipótese, é o painel mostrando "acima da meta".

Estado de segurança apurado em 2026-12-15: `bot_detection_log` = 35 detecções, **0 bloqueadas**, 4 IPs (18/11 a 13/12); `login_attempts` últimos 30 dias = 28 tentativas, 6 falhas, nenhum IP com 5+ falhas.
Leitura: existe detecção automática registrada sem mitigação. O painel abre em *detecção sem mitigação* — a meta de 4 h não fecha enquanto o bloqueio não acontecer.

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
    `blocked: true` é gravado **no ato do bloqueio** (`_shared/bot-protection.ts` e as três
    `*-public-react`), então `created_at` de uma linha bloqueada **é** o instante da mitigação.
    O que falta não é coluna: é o instante da **primeira** detecção daquele IP, sem o qual uma
    ação na requisição nº 1 e outra na nº 200 têm a mesma latência aparente (zero). Corrigido em
    24/12/2026 o cálculo que inflava a conta: requisições legítimas são logadas
    (`detection_reason: 'ok'`, `blocked: false`) para o rate-limit contar, e eram somadas como
    "detecção não mitigada" — 100 reações normais + 1 bloqueio davam `unmitigated = 100` e o
    painel pintava atenção para tráfego bom. O que está medido, então, é a cobertura (quantas
    detecções viraram bloqueio e quantos IPs reincidentes ficaram sem bloqueio), em
    `SecurityLevelsCard` — regressão coberta em
    `tests/hooks/infrastructure/useSecurityLevels.test.ts`.
