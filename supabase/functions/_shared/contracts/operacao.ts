// Contratos de entrada do grupo "operacao". Preenchido por lote.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import { legadaUnica, versionar } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";

// ========== e2e-cleanup ==========
// Chamado só pelo cliente de E2E (e2e/helpers/cleanup-client.ts:178-188), que
// manda `{ email, dryRun, sellerScope, sellerId?, nameFilterPrefix? }`.
//
// O campo que delimita O QUE é apagado é `email`: ele resolve o `user_id` pelo
// auth.admin (supabase/functions/e2e-cleanup/index.ts:375-400) e esse id vira o
// filtro de USER_ID_TABLES e de `seller_id` (index.ts:436). O e-mail ainda
// precisa estar em `E2E_CLEANUP_ALLOWED_EMAILS` (index.ts:337-373), então um
// e-mail qualquer não amplia a varredura: ele é recusado com 403.
// `nameFilterPrefix` só ESTREITA (index.ts:286-295).

/**
 * v1: nada endurecido. Cada campo é lido com `typeof === "string"` /
 * `=== false` / `=== "explicit"` e tem fallback no próprio handler
 * (index.ts:269, :270, :278, :280, :291), então valor de outro tipo hoje não é
 * recusado — cai no default. `email` NÃO é `required` aqui de propósito: quem
 * manda corpo sem e-mail hoje recebe 400 `{"error":"email_required"}` **e uma
 * linha de auditoria** (index.ts:296-314); marcar `required: true` na v1
 * trocaria essa mensagem e apagaria o registro de auditoria da tentativa.
 */
const E2E_CLEANUP_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "email", kind: "unknown", required: false },
  { name: "dryRun", kind: "unknown", required: false },
  { name: "sellerScope", kind: "unknown", required: false },
  { name: "sellerId", kind: "unknown", required: false },
  { name: "nameFilterPrefix", kind: "unknown", required: false },
];

/**
 * v2: aqui o escopo vira contrato. `email` passa a obrigatório e com formato —
 * é ele que resolve o `user_id` do DELETE; `sellerId` é o mesmo UUID do
 * `auth.users` com que é comparado (index.ts:437), e divergência já aborta com
 * 409; `dryRun` como boolean impede `{"dryRun":"false"}` (string) ser lido como
 * dry-run ligado; `sellerScope` só tem dois valores no handler (index.ts:277).
 * `nameFilterPrefix` com `min: 1` porque string vazia hoje vira "sem filtro".
 */
const E2E_CLEANUP_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "email", kind: "email", required: true, max: 320 },
  { name: "dryRun", kind: "boolean", required: false },
  { name: "sellerScope", kind: "enum", required: false, values: ["self", "explicit"] },
  { name: "sellerId", kind: "uuid", required: false },
  { name: "nameFilterPrefix", kind: "string", required: false, min: 1, max: 120 },
];

// ========== sicoob-seed-qa ==========
// Chamado pelo front dev em src/lib/qa-seed.ts:57-58 (`{ scenario }`) e pelo
// script scripts/seed-qa.mjs:54-55, que repassa `process.argv[2]` cru.

/**
 * v1: `scenario` é lido por desestruturação com default
 * (supabase/functions/sicoob-seed-qa/index.ts:85), e qualquer valor segue para
 * o INSERT em `qa_runs.scenario` (index.ts:88-97) e para as comparações de
 * cenário (index.ts:118, :127, :150, :155). Declarar `string` já recusaria
 * corpo que hoje chega ao banco, então `unknown`.
 */
const SEED_QA_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "scenario", kind: "unknown", required: false },
];

/**
 * v2: os cenários são os quatro ramos do handler mais o `default`
 * (index.ts:118-161). Fora dessa lista, a função hoje semeia só a base e grava
 * o rótulo em `qa_runs` sem avisar que o cenário não existe — é o erro de digitação
 * que some. Quem precisa de rótulo livre continua em v1.
 */
const SEED_QA_FIELDS_V2: readonly ContractFieldSpec[] = [
  {
    name: "scenario",
    kind: "enum",
    required: false,
    values: ["default", "consolidacao", "alcada-gestor", "rls-cross", "piloto"],
  },
];

// ========== ownership-audit ==========
// Dois chamadores: o cron diário (pg_cron + pg_net), sem corpo, e o botão
// "Executar auditoria agora" da UI de admin, que manda
// `{ triggered_by: 'manual_admin' }` (src/pages/admin/OwnershipAuditAdminPage.tsx:434-435).

/**
 * v1: `triggered_by` é filtrado por `typeof body.triggered_by === "string"`
 * (supabase/functions/ownership-audit/index.ts:48) — outro tipo é ignorado em
 * silêncio e a RPC recebe o default "cron" (index.ts:45). `unknown` mantém isso.
 */
const OWNERSHIP_AUDIT_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "triggered_by", kind: "unknown", required: false },
];

/**
 * v2: o valor vai para `_triggered_by` da RPC `audit_ownership_orphans` e é
 * gravado em `ownership_audit_reports.triggered_by` (index.ts:61-63). O teto de
 * 100 é folga sobre o único rótulo em uso ("manual_admin", 12 chars) e sobre o
 * default "cron"; não foi medido contra o tipo da coluna (NÃO VERIFICADO: a
 * tarefa proíbe rodar SQL).
 */
const OWNERSHIP_AUDIT_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "triggered_by", kind: "string", required: false, min: 1, max: 100 },
];

// ========== ownership-repair ==========
// Chamado pelo diálogo de admin em src/components/admin/OwnershipRepairDialog.tsx:78-79
// (`{ report_id, dry_run, triggered_by }`); `dry_run` falso só sai de lá no
// botão "aplicar".

/**
 * v1: `report_id` e `dry_run` não têm nenhuma checagem de tipo — vão direto
 * para a RPC e para o comparativo `!== false`
 * (supabase/functions/ownership-repair/index.ts:48, :56), então `unknown`.
 * `triggered_by` é `string` porque o handler já faz `.slice(0, 64)` nele
 * (index.ts:49): valor de outro tipo estoura `TypeError` e cai no catch
 * (index.ts:82-85). `nullable` porque `null` hoje funciona — `?? "manual_admin"`.
 */
const OWNERSHIP_REPAIR_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "report_id", kind: "unknown", required: false },
  { name: "dry_run", kind: "unknown", required: false },
  { name: "triggered_by", kind: "string", required: false, nullable: true },
];

/**
 * v2: `report_id` é o id de `ownership_audit_reports` (index.ts:56, :70), logo
 * UUID, e segue opcional/nulo porque a RPC aceita null (usa o último
 * relatório). `dry_run` como boolean fecha a porta de `{"dry_run":"false"}`
 * ser lido como dry-run — hoje qualquer valor diferente do literal `false`
 * mantém o reparo em simulação, mas o inverso (string "false") não aplica nada.
 * `max: 64` em `triggered_by` é o mesmo corte que o handler já faz, só que
 * recusando em vez de truncar.
 */
const OWNERSHIP_REPAIR_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "report_id", kind: "uuid", required: false, nullable: true },
  { name: "dry_run", kind: "boolean", required: false },
  { name: "triggered_by", kind: "string", required: false, min: 1, max: 64 },
];

// ========== github-fix-config ==========
// Ferramenta de dev: o corpo escolhe só a ação. Repo e PAT vêm da configuração
// do serviço (supabase/functions/github-fix-config/index.ts:36-41), nunca do
// corpo — não há campo de segredo para declarar aqui.

/**
 * v1: `action` já é validada hoje contra os dois valores aceitos, com 400
 * `{"error":"acao_invalida"}` (index.ts:33). `nullable` porque `null` hoje cai
 * no default "check" pelo `??` (index.ts:32), e sem `required` pelo mesmo
 * motivo: a UI chama sem corpo.
 */
const GITHUB_FIX_FIELDS_V1: readonly ContractFieldSpec[] = [
  {
    name: "action",
    kind: "enum",
    required: false,
    values: ["check", "open_pr"],
    nullable: true,
  },
];

/** v2: mesmos valores, sem `null` — quem pede v2 manda a ação ou omite o campo. */
const GITHUB_FIX_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "action", kind: "enum", required: false, values: ["check", "open_pr"] },
];

// ========== outbound-event-worker ==========
// Chamado pela cron `outbound-event-worker` sem corpo e, manualmente, com
// `{ "limit": n }` (supabase/functions/outbound-event-worker/index.ts:46-49):
// o valor entra direto no `claim_outbound_events(p_limit)`.

/**
 * v1: `limit` era qualquer coisa que `Number.isInteger` aceitasse no corpo cru
 * e caía em `LOTE_PADRAO` (50) quando não era inteiro. `unknown` mantém essa
 * tolerância: corpo vazio, `null` e string seguem entrando no lote padrão.
 */
const OUTBOUND_WORKER_FIELDS_V1: readonly ContractFieldSpec[] = [
  { name: "limit", kind: "unknown", required: false },
];

/**
 * v2: `limit` é inteiro entre 1 e o teto de 200 do handler
 * (index.ts:23-24, :47). Zero ou negativo não tem efeito e hoje só faz a RPC
 * devolver lote vazio sem dizer que o pedido estava errado.
 */
const OUTBOUND_WORKER_FIELDS_V2: readonly ContractFieldSpec[] = [
  { name: "limit", kind: "int", required: false, min: 1, max: 200 },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "e2e-cleanup": versionar(
    "e2e-cleanup",
    E2E_CLEANUP_FIELDS_V1,
    E2E_CLEANUP_FIELDS_V2,
    "Chamado pelo cliente de E2E em e2e/helpers/cleanup-client.ts:178-188, com token dedicado no header.",
  ),
  "sicoob-seed-qa": versionar(
    "sicoob-seed-qa",
    SEED_QA_FIELDS_V1,
    SEED_QA_FIELDS_V2,
    "Chamado por src/lib/qa-seed.ts:57 e por scripts/seed-qa.mjs:54 (argv[2] cru).",
  ),
  "ownership-audit": versionar(
    "ownership-audit",
    OWNERSHIP_AUDIT_FIELDS_V1,
    OWNERSHIP_AUDIT_FIELDS_V2,
    "Cron diário sem corpo + botão manual de src/pages/admin/OwnershipAuditAdminPage.tsx:434.",
  ),
  "ownership-repair": versionar(
    "ownership-repair",
    OWNERSHIP_REPAIR_FIELDS_V1,
    OWNERSHIP_REPAIR_FIELDS_V2,
    "Chamado por src/components/admin/OwnershipRepairDialog.tsx:78.",
  ),
  "outbound-event-worker": versionar(
    "outbound-event-worker",
    OUTBOUND_WORKER_FIELDS_V1,
    OUTBOUND_WORKER_FIELDS_V2,
    "Cron `outbound-event-worker` sem corpo; chamada manual manda `{ limit }`.",
  ),
  "github-fix-config": versionar(
    "github-fix-config",
    GITHUB_FIX_FIELDS_V1,
    GITHUB_FIX_FIELDS_V2,
    "Ferramenta de dev; o repositório vem da configuração do serviço, não do corpo.",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // Corpo não-JSON já era recusado com 400 {"error":"invalid_json"}
  // (supabase/functions/e2e-cleanup/index.ts:267); corpo vazio também, porque
  // `await req.json()` (index.ts:252) estoura em corpo vazio e cai no mesmo catch.
  "e2e-cleanup": legadaUnica("invalid_json"),
  // Nunca recusou corpo inválido (`req.json().catch(() => ({}))`,
  // supabase/functions/sicoob-seed-qa/index.ts:85). "seed_qa_failed" é o texto
  // genérico de falha da função (index.ts:187).
  "sicoob-seed-qa": legadaUnica("seed_qa_failed"),
  // Nunca recusou corpo inválido (try/catch em volta do `req.json()`,
  // supabase/functions/ownership-audit/index.ts:46-51). "erro_interno" é o texto
  // genérico que ela devolve em falha de RPC e no catch (index.ts:66, :106).
  "ownership-audit": legadaUnica("erro_interno"),
  // Nunca recusou corpo inválido (supabase/functions/github-fix-config/index.ts:31).
  // "acao_invalida" é o texto que ela já devolve para corpo com ação inválida
  // (index.ts:33) — o único erro de corpo que existe hoje nessa função.
  "github-fix-config": legadaUnica("acao_invalida"),
  // ownership-repair fica DE FORA de propósito: não existe texto genérico a
  // honrar. Os erros de hoje são de autorização ("forbidden",
  // "role_lookup_failed") ou repassam a mensagem do Postgres/da exceção
  // (supabase/functions/ownership-repair/index.ts:62, :84), que varia a cada
  // chamada. A v1 dele responde 400 com a mensagem padrão do contrato.
};
