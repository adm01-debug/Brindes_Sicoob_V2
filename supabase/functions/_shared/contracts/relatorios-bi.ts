// Contratos de entrada do grupo "relatorios-bi". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";
import { legadaUnica, mesmaForma, versionar } from "./_base.ts";

// ========== process-scheduled-reports ==========
// Só o caminho "Enviar agora" lê corpo: o lote interno
// (`x-sicoob-internal-secret`) nunca toca em `req.body`
// (supabase/functions/process-scheduled-reports/index.ts:228-265).
// `report_id` já é exigido hoje, e como UUID: `parseManualSendReportId` recusa
// qualquer outra coisa (manual-send.ts:47-51) e responde
// 400 {"error":"report_id_invalido"} (manual-send.ts:66). Corpo vazio cai no
// mesmo 400, então a v1 não liga `allowEmptyBody`.
const ENVIO_MANUAL_FIELDS: readonly ContractFieldSpec[] = [
  { name: "report_id", kind: "uuid", required: true },
];

// ========== bi-share-dossier ==========
// POST cria o token assinado. Hoje a função exige `clientId` e `clientName`
// como string e nada mais (index.ts:193): string vazia passa, por isso a v1 não
// tem `min`. `ramoAtividade` entra no payload como veio (`?? null`,
// index.ts:205) e `expiresInDays` passa por `Number(...)` (index.ts:200), então
// "7" em texto funciona hoje — na v1 os dois ficam `unknown`.
const SHARE_DOSSIER_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "clientId", kind: "string", required: true },
  { name: "clientName", kind: "string", required: true },
  { name: "ramoAtividade", kind: "unknown", required: false },
  { name: "expiresInDays", kind: "unknown", required: false },
];

/**
 * v2: `clientId` é UUID porque o próprio token é usado depois em
 * `get_client_seasonality_para_lembrete(_client_id uuid)` (index.ts:152-155) —
 * token com id fora de UUID gera erro de RPC na página pública, não no POST.
 * `expiresInDays` ganha a faixa que a função já aplica por `Math.min/Math.max`
 * (1 a 30, index.ts:200), que hoje é silenciosamente recortada; `clientName` e
 * `ramoAtividade` ganham teto largo (o nome e o ramo vêm da tela do dossiê).
 */
const SHARE_DOSSIER_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "clientId", kind: "uuid", required: true },
  { name: "clientName", kind: "string", required: true, min: 1, max: 200 },
  { name: "ramoAtividade", kind: "string", required: false, max: 120, nullable: true },
  { name: "expiresInDays", kind: "int", required: false, min: 1, max: 30 },
];

// ========== bi-copilot ==========
// `question` já é obrigatória e não pode ser vazia (index.ts:67); `context` cai
// em `{}` quando falta (index.ts:104) e `history` em `[]` (index.ts:75).
const COPILOT_FIELDS_V1: readonly ContractFieldSpec[] = [
  // Sem `max` na v1: o teto de 500 continua sendo aplicado pela própria função
  // (index.ts:67), com a mesma mensagem "Pergunta inválida.".
  { name: "question", kind: "string", required: true, min: 1 },
  { name: "context", kind: "unknown", required: false },
  { name: "history", kind: "unknown", required: false },
];

/**
 * v2: os tetos são os que a função já aplica depois do parse, não números
 * novos — teto maior aqui seria promessa que o handler recusa:
 * `question` ≤ 500 (index.ts:67), `history` ≤ 12 mensagens de ≤ 2000 chars e só
 * papel `user`/`assistant` (index.ts:76-91, que bloqueia `system` de propósito).
 * 500 é generoso para o uso real: a tela manda uma pergunta de chat
 * (src/components/bi/BIAiCopilot.tsx:262) e o contexto grande vai em `context`,
 * que tem teto próprio de 20.000 chars no prompt (index.ts:23,103-106).
 */
const COPILOT_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "question", kind: "string", required: true, min: 1, max: 500 },
  { name: "context", kind: "record", required: false, nullable: true },
  {
    name: "history",
    kind: "array",
    required: false,
    max: 12,
    fields: [
      { name: "role", kind: "enum", required: true, values: ["user", "assistant"] },
      { name: "content", kind: "string", required: true, max: 2000 },
    ],
  },
];

// ========== monthly-health-report ==========
// Chamado por pg_cron com `{"trigger":"cron"}`
// (supabase/migrations/20261207360000_doc34_relatorio_mensal_republicado_sem_typo.sql:100)
// e à mão sem corpo nenhum: `req.clone().json().then(ok, () => false)`
// (index.ts:94-97) trata corpo ausente como execução manual. Por isso
// `allowEmptyBody: true` e `trigger` opcional.
const MONTHLY_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "trigger", kind: "string", required: false },
];

/** v2: os dois únicos rótulos que a função distingue e registra (index.ts:94-98). */
const MONTHLY_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "trigger", kind: "enum", required: false, values: ["cron", "manual"] },
];

// ========== get-app-logs ==========
// Nenhum campo é validado hoje: `severity`/`table_name` seguem como vieram
// (index.ts:31,41-48) e `limit`/`offset` passam por `Number(...) || default`
// (index.ts:32-33), então "50" em texto funciona. A v1 fica `unknown` nos
// quatro para não recusar nada que hoje responde.
const APP_LOGS_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "severity", kind: "unknown", required: false },
  { name: "table_name", kind: "unknown", required: false },
  { name: "limit", kind: "unknown", required: false },
  { name: "offset", kind: "unknown", required: false },
];

/**
 * v2: `limit` ganha a faixa que a função já recorta (1 a MAX_LIMIT = 500,
 * index.ts:7,32) e `offset` o piso 0 (index.ts:33). `severity` fica `string` e
 * NÃO vira enum: a coluna `query_telemetry.severity` é texto livre com
 * 'slow'/'very_slow'/'error'
 * (supabase/migrations/20260314133410_b4a5983b-76fc-4419-b422-a590dc0fa2ed.sql:13),
 * enquanto a tela oferece outros quatro rótulos
 * (src/components/admin/telemetry/AppLogsTable.tsx:61) — enum travaria o filtro
 * justamente nos valores gravados.
 */
const APP_LOGS_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "severity", kind: "string", required: false, max: 32 },
  { name: "table_name", kind: "string", required: false, max: 200 },
  { name: "limit", kind: "int", required: false, min: 1, max: 500 },
  { name: "offset", kind: "int", required: false, min: 0 },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "process-scheduled-reports": mesmaForma(
    "process-scheduled-reports",
    ENVIO_MANUAL_FIELDS,
    'Corpo só no "Enviar agora" (JWT); o lote interno não lê corpo.',
  ),
  "bi-share-dossier": versionar(
    "bi-share-dossier",
    SHARE_DOSSIER_FIELDS_V1,
    SHARE_DOSSIER_FIELDS_V2,
    "POST do botão Compartilhar do dossiê (src/components/bi/ShareDossierButton.tsx:47-53).",
  ),
  "bi-copilot": versionar(
    "bi-copilot",
    COPILOT_FIELDS_V1,
    COPILOT_FIELDS_V2,
    'Chat "Pergunte ao BI" (src/components/bi/BIAiCopilot.tsx:53).',
  ),
  "monthly-health-report": versionar(
    "monthly-health-report",
    MONTHLY_FIELDS_V1,
    MONTHLY_FIELDS_V2,
    "pg_cron mensal (dispatch_sicoob_monthly_health_report) e consulta manual sem corpo.",
  ),
  "get-app-logs": versionar(
    "get-app-logs",
    APP_LOGS_FIELDS_V1,
    APP_LOGS_FIELDS_V2,
    "Tabela de telemetria do admin (src/components/admin/telemetry/AppLogsTable.tsx:69-70).",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // Corpo vazio, JSON quebrado e `report_id` fora de UUID caíam todos no mesmo
  // 400 {"error":"report_id_invalido"} (manual-send.ts:66), que o front trata
  // pelo `default` de describeSendNowFailure (src/hooks/useScheduledReports.ts:100).
  "process-scheduled-reports": legadaUnica("report_id_invalido"),
  // `req.json().catch(() => null)` + checagem de tipo respondiam 400
  // {"error":"Invalid body"} para corpo vazio, quebrado ou sem clientId/clientName
  // (index.ts:192-198).
  "bi-share-dossier": legadaUnica("Invalid body"),
  // Aqui os dois textos são diferentes hoje e seguem diferentes: JSON quebrado
  // (e corpo vazio, que faz `req.json()` lançar) responde "Corpo da requisição
  // inválido." (index.ts:58-65); pergunta ausente, vazia ou longa demais
  // responde "Pergunta inválida." (index.ts:67-72). `legadaUnica` apagaria essa
  // distinção, que o chat mostra ao vendedor.
  "bi-copilot": {
    validation_failed: "Pergunta inválida.",
    invalid_json: "Corpo da requisição inválido.",
    empty_body: "Corpo da requisição inválido.",
  },
  // `await req.json()` sem corpo ou com JSON quebrado já respondia 400
  // {"error":"Corpo da requisição inválido."} (index.ts:23-30); campo inválido
  // não era recusado, então herda o mesmo texto.
  "get-app-logs": legadaUnica("Corpo da requisição inválido."),
  // `monthly-health-report` fica de fora de propósito: a função nunca recusou
  // corpo (index.ts:94-97 trata falha de parse como execução manual) e não há
  // texto fixo de erro de corpo para herdar — o 500 devolve a mensagem da
  // exceção (index.ts:176). Sem texto legado inventado, a v1 responde a
  // mensagem padrão do envelope.
};
