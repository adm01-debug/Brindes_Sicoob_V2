// Contrato de entrada das edge functions: versão negociada, envelope único de
// erro de validação e tradução das issues do Zod em lista de campos.
//
// Este módulo NÃO importa nada de propósito (nem Zod, nem std do Deno): é o
// mesmo padrão de `expert-chat-contract.ts`, e é o que permite a suíte do
// Vitest (Node, Zod 4) medir exatamente o contrato que a edge roda em Deno
// (Zod 3). Quem precisa de Zod recebe a instância por parâmetro
// (`buildContractSchema(z, spec)`), então o módulo serve aos dois runtimes sem
// fixar major de Zod.

// ========== Versionamento ==========

/** Cabeçalho que o chamador usa para escolher a versão do contrato. */
export const CONTRACT_VERSION_HEADER = "x-contract-version";
/** Alternativa em query string, para chamador que não controla cabeçalho (n8n, trigger). */
export const CONTRACT_VERSION_QUERY = "contract_version";

export const CONTRACT_VERSIONS = ["v1", "v2"] as const;
export type ContractVersion = (typeof CONTRACT_VERSIONS)[number];

/**
 * Quem não pede versão continua em v1: é a resposta que os consumidores de hoje
 * (triggers de banco, n8n, Bitrix) já tratam. Mudar esse padrão sem avisar
 * quebraria integração em produção.
 */
export const DEFAULT_CONTRACT_VERSION: ContractVersion = "v1";
/** Versão corrente, a que recebe o envelope único e o 422. */
export const CURRENT_CONTRACT_VERSION: ContractVersion = "v2";
/** Versões aceitas mas em depreciação: respondem com `Deprecation: true`. */
export const DEPRECATED_CONTRACT_VERSIONS: readonly ContractVersion[] = ["v1"];

export function isContractVersion(value: unknown): value is ContractVersion {
  return typeof value === "string" &&
    (CONTRACT_VERSIONS as readonly string[]).includes(value.trim().toLowerCase());
}

/**
 * Lê a versão pedida no cabeçalho e, na falta dele, na query string.
 * Versão desconhecida não cai em silêncio no padrão: devolve `supported`,
 * para o handler responder 400/422 em vez de validar com o contrato errado.
 */
export function resolveContractVersion(
  req: { headers: { get(name: string): string | null }; url?: string },
): { version: ContractVersion; requested: string | null; supported: boolean } {
  let requested = req.headers.get(CONTRACT_VERSION_HEADER);
  if (requested === null || requested.trim() === "") {
    requested = null;
    if (typeof req.url === "string" && req.url !== "") {
      try {
        const fromQuery = new URL(req.url).searchParams.get(CONTRACT_VERSION_QUERY);
        if (fromQuery !== null && fromQuery.trim() !== "") requested = fromQuery;
      } catch {
        // URL inválida não deve derrubar a negociação: segue no padrão.
      }
    }
  }
  if (requested === null) {
    return { version: DEFAULT_CONTRACT_VERSION, requested: null, supported: true };
  }
  const normalized = requested.trim().toLowerCase();
  if (isContractVersion(normalized)) {
    return { version: normalized as ContractVersion, requested, supported: true };
  }
  return { version: DEFAULT_CONTRACT_VERSION, requested, supported: false };
}

// ========== Códigos estáveis ==========

/** Código do erro inteiro (campo `code` do envelope). */
export const CONTRACT_ERROR_CODES = {
  validationFailed: "validation_failed",
  invalidJson: "invalid_json",
  emptyBody: "empty_body",
  unsupportedVersion: "unsupported_contract_version",
  payloadTooLarge: "payload_too_large",
} as const;
export type ContractErrorCode =
  (typeof CONTRACT_ERROR_CODES)[keyof typeof CONTRACT_ERROR_CODES];

/** Código por campo (campo `fields[].code` do envelope). */
export const CONTRACT_FIELD_CODES = {
  required: "required",
  empty: "empty",
  invalidType: "invalid_type",
  invalidFormat: "invalid_format",
  invalidValue: "invalid_value",
  tooShort: "too_short",
  tooLong: "too_long",
  tooSmall: "too_small",
  tooLarge: "too_large",
  unknownField: "unknown_field",
  invalid: "invalid",
} as const;
export type ContractFieldCode =
  (typeof CONTRACT_FIELD_CODES)[keyof typeof CONTRACT_FIELD_CODES];

export interface ContractFieldError {
  /** Caminho do campo: `metadata.origin`, `items[0].sku`, ou `_body` para o corpo todo. */
  field: string;
  code: ContractFieldCode;
  message: string;
}

/** Envelope único: código, mensagem e lista de campos. */
export interface ContractErrorEnvelope {
  code: ContractErrorCode;
  message: string;
  fields: ContractFieldError[];
  contract_version: ContractVersion;
  request_id?: string;
}

/** Corpo legado da v1, igual ao que os endpoints já devolviam em 400. */
export interface LegacyErrorBody {
  error: string;
  details?: Record<string, string[]>;
}

/** Caminho do corpo inteiro, quando a issue não aponta para campo nenhum. */
export const CONTRACT_BODY_FIELD = "_body";

// ========== Tradução das issues do Zod ==========

/**
 * Issue do Zod vista de fora, sem importar Zod. Zod 3 e Zod 4 divergem em
 * alguns códigos (`invalid_string` virou `invalid_format`, `invalid_enum_value`
 * virou `invalid_value`) e em como marcam ausência (`received: "undefined"` em
 * 3, `input: undefined` em 4). O normalizador aceita as duas formas.
 */
export interface ZodLikeIssue {
  code?: string;
  path?: Array<string | number>;
  message?: string;
  expected?: string;
  received?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
  /** Zod 3 usa `type`; Zod 4 usa `origin` para o mesmo papel. */
  type?: string;
  origin?: string;
  validation?: string;
  format?: string;
  keys?: string[];
  input?: unknown;
}

/** Monta `metadata.origin` / `items[0].sku` a partir do path da issue. */
export function contractFieldPath(path: ReadonlyArray<string | number> | undefined): string {
  if (!path || path.length === 0) return CONTRACT_BODY_FIELD;
  let out = "";
  for (const part of path) {
    if (typeof part === "number") {
      out += `[${part}]`;
    } else {
      out += out === "" ? part : `.${part}`;
    }
  }
  return out === "" ? CONTRACT_BODY_FIELD : out;
}

/**
 * Resolve o valor que o corpo traz no caminho da issue, para distinguir campo
 * AUSENTE de campo com TIPO ERRADO.
 *
 * Isto não é zelo à toa: no Zod 4 as duas falhas geram a MESMA issue
 * (`{code:"invalid_type", expected:"string"}`, sem `received` e sem `input`),
 * enquanto o Zod 3 ainda diferencia por `received: "undefined"`. Decidir pelo
 * corpo é o único jeito de o envelope dizer `required` nas duas versões de Zod
 * — ou seja, de o que a suíte mede (Zod 4) ser o que o endpoint responde
 * (Zod 3).
 */
function valorNoCaminho(
  input: unknown,
  path: ReadonlyArray<string | number> | undefined,
): { encontrado: boolean; valor: unknown } {
  if (!path || path.length === 0) return { encontrado: true, valor: input };
  let atual: unknown = input;
  for (const parte of path) {
    if (atual === null || atual === undefined) return { encontrado: false, valor: undefined };
    if (typeof parte === "number") {
      if (!Array.isArray(atual) || parte >= atual.length) return { encontrado: false, valor: undefined };
      atual = atual[parte];
      continue;
    }
    if (typeof atual !== "object") return { encontrado: false, valor: undefined };
    if (!Object.prototype.hasOwnProperty.call(atual, parte)) {
      return { encontrado: false, valor: undefined };
    }
    atual = (atual as Record<string, unknown>)[parte];
  }
  return { encontrado: true, valor: atual };
}

/** Invólucro do corpo recebido: a presença do objeto diz "tenho o corpo em mãos". */
export interface CorpoRecebido {
  valor: unknown;
}

function isMissing(issue: ZodLikeIssue, corpo?: CorpoRecebido): boolean {
  if (corpo) {
    const { encontrado, valor } = valorNoCaminho(corpo.valor, issue.path);
    return !encontrado || valor === undefined;
  }
  // Sem o corpo em mãos sobra o que a issue diz: Zod 3 traz `received`,
  // Zod 4 às vezes traz `input`.
  if (issue.received === "undefined") return true;
  if (Object.prototype.hasOwnProperty.call(issue, "input") && issue.input === undefined) return true;
  return false;
}

/** Alvo medido em tamanho (texto ou lista), não em grandeza numérica. */
function temTamanho(issue: ZodLikeIssue): boolean {
  const alvo = issue.type ?? issue.origin;
  return alvo === "string" || alvo === "array" || alvo === "set" || alvo === "file";
}

function numberOf(value: number | bigint | undefined): number | undefined {
  if (typeof value === "bigint") return Number(value);
  return typeof value === "number" ? value : undefined;
}

/**
 * Converte o código da issue no código estável do contrato. Passando `corpo`,
 * `invalid_type` vira `required` quando o campo não veio.
 */
export function contractFieldCode(
  issue: ZodLikeIssue,
  corpo?: CorpoRecebido,
): ContractFieldCode {
  const code = issue.code ?? "";
  switch (code) {
    case "invalid_type":
      return isMissing(issue, corpo)
        ? CONTRACT_FIELD_CODES.required
        : CONTRACT_FIELD_CODES.invalidType;
    case "too_small": {
      const min = numberOf(issue.minimum);
      if (temTamanho(issue)) {
        return min === 1 ? CONTRACT_FIELD_CODES.empty : CONTRACT_FIELD_CODES.tooShort;
      }
      return CONTRACT_FIELD_CODES.tooSmall;
    }
    case "too_big":
      return temTamanho(issue) ? CONTRACT_FIELD_CODES.tooLong : CONTRACT_FIELD_CODES.tooLarge;
    // `invalid_string` (Zod 3) e `invalid_format` (Zod 4) são o mesmo caso.
    case "invalid_string":
    case "invalid_format":
      return CONTRACT_FIELD_CODES.invalidFormat;
    // `invalid_enum_value` (Zod 3) e `invalid_value` (Zod 4) são o mesmo caso.
    case "invalid_enum_value":
    case "invalid_value":
    case "invalid_literal":
      // Campo de `enum` ausente não vira `invalid_type` no Zod 4: vem como
      // `invalid_value`. Quem não mandou o campo precisa ler "required", senão
      // o cliente procura valor errado onde não há valor nenhum.
      return isMissing(issue, corpo)
        ? CONTRACT_FIELD_CODES.required
        : CONTRACT_FIELD_CODES.invalidValue;
    case "unrecognized_keys":
      return CONTRACT_FIELD_CODES.unknownField;
    default:
      return CONTRACT_FIELD_CODES.invalid;
  }
}

/**
 * Lista de campos do envelope, uma entrada por issue, em ordem estável.
 * `unrecognized_keys` vira uma entrada por chave desconhecida.
 */
export function toContractFields(
  issues: ReadonlyArray<ZodLikeIssue> | undefined | null,
  corpo?: CorpoRecebido,
): ContractFieldError[] {
  if (!issues || issues.length === 0) return [];
  const out: ContractFieldError[] = [];
  for (const issue of issues) {
    const message = typeof issue.message === "string" && issue.message !== ""
      ? issue.message
      : "Valor inválido";
    if (issue.code === "unrecognized_keys" && Array.isArray(issue.keys) && issue.keys.length > 0) {
      const prefix = contractFieldPath(issue.path);
      for (const key of issue.keys) {
        out.push({
          field: prefix === CONTRACT_BODY_FIELD ? String(key) : `${prefix}.${String(key)}`,
          code: CONTRACT_FIELD_CODES.unknownField,
          message,
        });
      }
      continue;
    }
    out.push({
      field: contractFieldPath(issue.path),
      code: contractFieldCode(issue, corpo),
      message,
    });
  }
  return out;
}

// ========== Respostas ==========

/** `{ code, message, fields }` — o envelope único pedido pela v2. */
export function contractErrorEnvelope(
  code: ContractErrorCode,
  message: string,
  fields: ContractFieldError[] = [],
  options: { version?: ContractVersion; requestId?: string | null } = {},
): ContractErrorEnvelope {
  const envelope: ContractErrorEnvelope = {
    code,
    message,
    fields,
    contract_version: options.version ?? CURRENT_CONTRACT_VERSION,
  };
  if (options.requestId) envelope.request_id = options.requestId;
  return envelope;
}

/** Corpo da v1: mesma forma que `parseBodyWithSchema` já devolvia em 400. */
export function legacyErrorBody(message: string, fields: ContractFieldError[] = []): LegacyErrorBody {
  if (fields.length === 0) return { error: message };
  const details: Record<string, string[]> = {};
  for (const field of fields) {
    (details[field.field] ??= []).push(field.message);
  }
  return { error: message, details };
}

/**
 * Status da falha de validação por versão: v1 mantém 400 (o que os chamadores
 * de hoje tratam) e v2 passa a 422, que é o status certo para corpo bem-formado
 * e semanticamente inválido.
 */
export function contractErrorStatus(version: ContractVersion, code: ContractErrorCode): number {
  if (code === CONTRACT_ERROR_CODES.payloadTooLarge) return 413;
  if (code === CONTRACT_ERROR_CODES.unsupportedVersion) return 400;
  // JSON malformado e corpo vazio continuam 400 nas duas versões: a requisição
  // em si está errada, não é falha semântica de campo.
  if (code !== CONTRACT_ERROR_CODES.validationFailed) return 400;
  return version === "v1" ? 400 : 422;
}

/** Cabeçalhos de versão, inclusive o aviso de depreciação. */
export function contractResponseHeaders(
  version: ContractVersion,
  base: Record<string, string> = {},
  requestId?: string | null,
): Record<string, string> {
  const headers: Record<string, string> = {
    ...base,
    "Content-Type": "application/json",
    "X-Contract-Version": version,
  };
  // O envelope da v2 traz `request_id` no corpo; o corpo legado da v1 não pode
  // ganhar campo novo sem deixar de ser legado. O cabeçalho serve às duas, e
  // sem ele uma recusa na v1 ficaria sem rastro nenhum — foi o que aconteceria
  // com o 500 do secure-upload, que respondia `{error, request_id}`.
  if (requestId) headers["X-Request-Id"] = requestId;
  if (DEPRECATED_CONTRACT_VERSIONS.includes(version)) {
    headers["Deprecation"] = "true";
    headers["X-Contract-Current-Version"] = CURRENT_CONTRACT_VERSION;
  }
  return headers;
}

/**
 * Resposta de erro já na versão certa: envelope + 422 na v2, corpo legado + 400
 * na v1. É o único lugar que decide forma e status, para os endpoints não
 * divergirem de novo.
 */
export function contractErrorResponse(
  code: ContractErrorCode,
  message: string,
  fields: ContractFieldError[] = [],
  options: {
    version?: ContractVersion;
    corsHeaders?: Record<string, string>;
    requestId?: string | null;
    /**
     * Texto que a v1 deve devolver em `error`, quando difere da mensagem nova.
     * É o que mantém o consumidor que casa o texto (não só o status): o
     * webhook-dispatcher respondia "Invalid body" e o admin-audit-hook
     * "request_failed" para qualquer corpo inválido.
     */
    legacyMessage?: string;
  } = {},
): Response {
  const version = options.version ?? DEFAULT_CONTRACT_VERSION;
  const body = version === "v1"
    ? legacyErrorBody(options.legacyMessage ?? message, fields)
    : contractErrorEnvelope(code, message, fields, { version, requestId: options.requestId });
  return new Response(JSON.stringify(body), {
    status: contractErrorStatus(version, code),
    headers: contractResponseHeaders(version, options.corsHeaders ?? {}, options.requestId),
  });
}

// ========== Especificação declarativa dos contratos ==========

export type ContractFieldKind =
  | "string"
  | "uuid"
  | "email"
  | "url"
  | "datetime"
  | "int"
  | "number"
  | "boolean"
  | "enum"
  | "object"
  | "record"
  | "array"
  | "unknown";

export interface ContractFieldSpec {
  name: string;
  kind: ContractFieldKind;
  required: boolean;
  /** Mínimo de caracteres (string), itens (array) ou valor (number/int). */
  min?: number;
  max?: number;
  /** Valores aceitos quando `kind` é `enum`. */
  values?: readonly string[];
  /** Campos internos quando `kind` é `object`, ou de cada item quando é `array`. */
  fields?: readonly ContractFieldSpec[];
  /** Aceita `null` explícito além do tipo. */
  nullable?: boolean;
}

export interface ContractSpec {
  /** Nome da pasta da edge function. */
  endpoint: string;
  version: ContractVersion;
  /** `reject` devolve `unknown_field`; `strip` descarta chave extra em silêncio. */
  unknownKeys: "strip" | "reject";
  fields: readonly ContractFieldSpec[];
  /**
   * Campos que a v1 declara e esta versão retira de propósito, para que
   * `unknownKeys: "reject"` passe a recusá-los como `unknown_field`. Só faz
   * sentido na v2, e só para campo que a v1 declara apenas para poder recusar
   * (caso de `send-transactional-email`, cujos campos de destinatário são
   * recusados com 422 pela própria função). Sem esta lista, retirar campo da
   * v2 é regressão: quem migra de versão perde entrada que a v1 aceitava.
   */
  camposRetirados?: readonly string[];
  /** Por que esse contrato é assim — citando o consumidor real. */
  observacao?: string;
}

/** Instância de Zod vista de fora, só com o que o builder usa. */
interface ZodLike {
  object: (shape: Record<string, unknown>) => {
    strict: () => unknown;
    partial?: () => unknown;
  };
  string: () => Record<string, (...args: unknown[]) => unknown>;
  number: () => Record<string, (...args: unknown[]) => unknown>;
  boolean: () => { optional: () => unknown; nullable: () => unknown };
  record: (key: unknown, value: unknown) => { optional: () => unknown; nullable: () => unknown };
  enum: (values: readonly string[]) => { optional: () => unknown; nullable: () => unknown };
  array: (item: unknown) => Record<string, (...args: unknown[]) => unknown>;
  unknown: () => { optional: () => unknown; nullable: () => unknown };
}

function buildField(z: ZodLike, spec: ContractFieldSpec, unknownKeys: "strip" | "reject"): any {
  const zz = z as any;
  // `.strict()` precisa descer na recursão: objeto aninhado sem strict
  // descartaria chave desconhecida em silêncio, e a v2 prometeu recusá-la.
  const objeto = (campos: readonly ContractFieldSpec[]) => {
    const node = zz.object(
      Object.fromEntries(campos.map((f) => [f.name, buildField(z, f, unknownKeys)])),
    );
    return unknownKeys === "reject" ? node.strict() : node;
  };
  let node: any;
  switch (spec.kind) {
    case "uuid":
      node = zz.string().uuid();
      break;
    case "email":
      node = zz.string().email();
      break;
    case "url":
      node = zz.string().url();
      break;
    case "datetime":
      node = zz.string().datetime();
      break;
    case "string":
      node = zz.string();
      if (spec.min !== undefined) node = node.min(spec.min);
      if (spec.max !== undefined) node = node.max(spec.max);
      break;
    case "int":
      node = zz.number().int();
      if (spec.min !== undefined) node = node.min(spec.min);
      if (spec.max !== undefined) node = node.max(spec.max);
      break;
    case "number":
      node = zz.number();
      if (spec.min !== undefined) node = node.min(spec.min);
      if (spec.max !== undefined) node = node.max(spec.max);
      break;
    case "boolean":
      node = zz.boolean();
      break;
    case "enum":
      // Enum sem valores monta `z.enum([])`, que não lança e recusa TODO valor:
      // o endpoint quebraria por inteiro em produção sem sinal no build.
      if (!spec.values || spec.values.length === 0) {
        throw new Error(`Contrato inválido: campo "${spec.name}" é enum sem valores aceitos`);
      }
      node = zz.enum(spec.values as readonly string[]);
      break;
    case "record":
      // Chaves livres com valor qualquer. A forma de dois argumentos existe no
      // Zod 3 e e OBRIGATORIA no Zod 4, entao serve aos dois runtimes.
      node = zz.record(zz.string(), zz.unknown());
      break;
    case "object":
      node = objeto(spec.fields ?? []);
      break;
    case "array":
      node = zz.array(
        // Item escalar: um único campo com nome vazio descreve o próprio item.
        spec.fields && spec.fields.length === 1 && spec.fields[0].name === "" &&
          spec.fields[0].kind !== "object"
          ? buildField(z, spec.fields[0], unknownKeys)
          // Sem `fields` o item é livre. Antes virava `z.object({})`, que
          // recusava lista de strings e apagava o conteúdo de cada objeto.
          : spec.fields && spec.fields.length > 0
          ? objeto(spec.fields)
          : zz.unknown(),
      );
      if (spec.min !== undefined) node = node.min(spec.min);
      if (spec.max !== undefined) node = node.max(spec.max);
      break;
    case "unknown":
    default:
      node = zz.unknown();
      break;
  }
  if (spec.nullable) node = node.nullable();
  if (!spec.required) node = node.optional();
  return node;
}

/**
 * Monta o schema Zod da especificação, com a instância de Zod do runtime que
 * chamou. A edge passa o Zod 3 dela; o teste passa o Zod da raiz. Assim o que a
 * suíte mede é a mesma definição que o endpoint aplica.
 */
export function buildContractSchema(z: unknown, spec: ContractSpec): any {
  const zz = z as any;
  const shape = Object.fromEntries(
    spec.fields.map((f) => [f.name, buildField(zz as ZodLike, f, spec.unknownKeys)]),
  );
  const object = zz.object(shape);
  return spec.unknownKeys === "reject" ? object.strict() : object;
}

// ========== Leitura e validação do corpo ==========

export type ContractParseResult<T> =
  | { ok: true; data: T; version: ContractVersion }
  | { ok: false; response: Response; version: ContractVersion };

/**
 * Lê o corpo, negocia a versão e valida contra a especificação da versão
 * escolhida. Em falha devolve a resposta já no formato da versão: 400 legado na
 * v1, 422 com envelope `{ code, message, fields }` na v2.
 *
 * O Zod entra por parâmetro para o módulo seguir sem dependência: cada edge
 * passa a instância que já importa (Zod 3), e a suíte passa a da raiz (Zod 4),
 * medindo a mesma especificação.
 */
export async function parseContractBody<T = Record<string, unknown>>(
  req: Request,
  z: unknown,
  contracts: Record<ContractVersion, ContractSpec>,
  options: {
    corsHeaders?: Record<string, string>;
    requestId?: string | null;
    /** Corpo ausente é aceito como `{}` (caso do cron, que não manda nada). */
    allowEmptyBody?: boolean;
    /**
     * Mensagens que a v1 devolve por código, iguais às de antes do contrato.
     * Vêm de `EDGE_CONTRACT_LEGACY_MESSAGES` em `edge-contracts.ts`.
     */
    legacyMessages?: Partial<Record<ContractErrorCode, string>>;
  } = {},
): Promise<ContractParseResult<T>> {
  const corsHeaders = options.corsHeaders ?? {};
  const requestId = options.requestId ?? null;
  const legada = (code: ContractErrorCode): string | undefined => options.legacyMessages?.[code];
  const negociada = resolveContractVersion(req);
  const version = negociada.version;

  if (!negociada.supported) {
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.unsupportedVersion,
        `Versão de contrato não suportada: ${negociada.requested}. Aceitas: ${CONTRACT_VERSIONS.join(", ")}.`,
        [{
          field: CONTRACT_VERSION_HEADER,
          code: CONTRACT_FIELD_CODES.invalidValue,
          message: `Use uma de: ${CONTRACT_VERSIONS.join(", ")}.`,
        }],
        // A recusa de versão é sempre descrita no formato corrente: o chamador
        // pediu uma versão que não existe, então não há contrato legado a honrar.
        { version: CURRENT_CONTRACT_VERSION, corsHeaders, requestId },
      ),
    };
  }

  let raw: unknown;
  try {
    const texto = await req.text();
    if (texto.trim() === "") {
      if (options.allowEmptyBody !== true) {
        return {
          ok: false,
          version,
          response: contractErrorResponse(
            CONTRACT_ERROR_CODES.emptyBody,
            "Corpo da requisição é obrigatório",
            [],
            {
              version,
              corsHeaders,
              requestId,
              legacyMessage: legada(CONTRACT_ERROR_CODES.emptyBody),
            },
          ),
        };
      }
      raw = {};
    } else {
      raw = JSON.parse(texto);
    }
  } catch {
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.invalidJson,
        "Corpo da requisição não é JSON válido",
        [],
        { version, corsHeaders, requestId, legacyMessage: legada(CONTRACT_ERROR_CODES.invalidJson) },
      ),
    };
  }

  return validarContraContrato<T>(raw, z, contracts[version], version, {
    corsHeaders,
    requestId,
    legacyMessage: legada(CONTRACT_ERROR_CODES.validationFailed),
  });
}

/**
 * Valida um corpo JÁ desserializado contra a especificação da versão. É o
 * miolo comum de `parseContractBody`, `parseContractText` e
 * `parseContractFormData`: quem já leu o corpo por conta própria (porque
 * confere HMAC sobre os bytes originais, porque lê com teto de tamanho, ou
 * porque o corpo é FormData) chega aqui com o valor em mãos.
 */
export function validarContraContrato<T = Record<string, unknown>>(
  raw: unknown,
  z: unknown,
  spec: ContractSpec,
  version: ContractVersion,
  options: {
    corsHeaders?: Record<string, string>;
    requestId?: string | null;
    legacyMessage?: string;
  } = {},
): ContractParseResult<T> {
  const schema = buildContractSchema(z, spec);
  const result = schema.safeParse(raw);
  if (!result.success) {
    const fields = toContractFields(result.error?.issues as ZodLikeIssue[] | undefined, {
      valor: raw,
    });
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.validationFailed,
        "Falha de validação do corpo da requisição",
        fields,
        {
          version,
          corsHeaders: options.corsHeaders,
          requestId: options.requestId,
          legacyMessage: options.legacyMessage,
        },
      ),
    };
  }
  return { ok: true, data: result.data as T, version };
}

/**
 * Valida um corpo que o chamador já leu como texto, sem tocar no stream.
 *
 * Existe para os endpoints em que ler o corpo pelo `parseContractBody` não é
 * opção: `webhook-inbound` confere o HMAC sobre os bytes originais antes de
 * desserializar, e `quote-price-attestation` lê com teto de tamanho. Nos dois,
 * a validação por schema tem de acontecer DEPOIS da leitura própria — e é isso
 * que esta função faz, com o mesmo envelope e os mesmos códigos.
 */
export function parseContractText<T = Record<string, unknown>>(
  texto: string,
  req: Request,
  z: unknown,
  contracts: Record<ContractVersion, ContractSpec>,
  options: {
    corsHeaders?: Record<string, string>;
    requestId?: string | null;
    allowEmptyBody?: boolean;
    legacyMessages?: Partial<Record<ContractErrorCode, string>>;
  } = {},
): ContractParseResult<T> {
  const { corsHeaders, requestId } = options;
  const legada = (code: ContractErrorCode) => options.legacyMessages?.[code];
  const negociada = resolveContractVersion(req);
  const version = negociada.version;

  if (!negociada.supported) {
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.unsupportedVersion,
        `Versão de contrato não suportada: ${negociada.requested}. Aceitas: ${
          CONTRACT_VERSIONS.join(", ")
        }.`,
        [{
          field: CONTRACT_VERSION_HEADER,
          code: CONTRACT_FIELD_CODES.invalidValue,
          message: `Use uma de: ${CONTRACT_VERSIONS.join(", ")}.`,
        }],
        { version: CURRENT_CONTRACT_VERSION, corsHeaders, requestId },
      ),
    };
  }

  let raw: unknown;
  if (texto.trim() === "") {
    if (options.allowEmptyBody !== true) {
      return {
        ok: false,
        version,
        response: contractErrorResponse(
          CONTRACT_ERROR_CODES.emptyBody,
          "Corpo da requisição é obrigatório",
          [],
          {
            version,
            corsHeaders,
            requestId,
            legacyMessage: legada(CONTRACT_ERROR_CODES.emptyBody),
          },
        ),
      };
    }
    raw = {};
  } else {
    try {
      raw = JSON.parse(texto);
    } catch {
      return {
        ok: false,
        version,
        response: contractErrorResponse(
          CONTRACT_ERROR_CODES.invalidJson,
          "Corpo da requisição não é JSON válido",
          [],
          {
            version,
            corsHeaders,
            requestId,
            legacyMessage: legada(CONTRACT_ERROR_CODES.invalidJson),
          },
        ),
      };
    }
  }

  return validarContraContrato<T>(raw, z, contracts[version], version, {
    corsHeaders,
    requestId,
    legacyMessage: legada(CONTRACT_ERROR_CODES.validationFailed),
  });
}

/** Descrição de um arquivo recebido por FormData, sem os bytes. */
export interface ContractFileInfo {
  filename: string;
  size: number;
  type: string;
}

export interface ContractFormDataResult<T> {
  ok: boolean;
  version: ContractVersion;
  /** Os campos validados. Presente só quando `ok`. */
  data?: T;
  /** O FormData já lido, para o handler pegar os bytes sem reler o stream. */
  form?: FormData;
  /** A resposta de recusa, pronta. Presente só quando `!ok`. */
  response?: Response;
}

/**
 * Valida os CAMPOS de um corpo `multipart/form-data`.
 *
 * O arquivo em si não é JSON e não passa por schema — mas tudo ao redor dele é
 * texto (`orderId`, `purpose`, `folder`, `bucket`) e estava sem validação
 * nenhuma. Cada entrada `File` vira `{ filename, size, type }`, então a spec
 * pode declarar teto de tamanho e tipo sem o conteúdo sair do lugar. O
 * `FormData` já lido volta no resultado, para o handler usar os bytes.
 */
export async function parseContractFormData<T = Record<string, unknown>>(
  req: Request,
  z: unknown,
  contracts: Record<ContractVersion, ContractSpec>,
  options: {
    corsHeaders?: Record<string, string>;
    requestId?: string | null;
    legacyMessages?: Partial<Record<ContractErrorCode, string>>;
  } = {},
): Promise<ContractFormDataResult<T>> {
  const { corsHeaders, requestId } = options;
  const legada = (code: ContractErrorCode) => options.legacyMessages?.[code];
  const negociada = resolveContractVersion(req);
  const version = negociada.version;

  if (!negociada.supported) {
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.unsupportedVersion,
        `Versão de contrato não suportada: ${negociada.requested}. Aceitas: ${
          CONTRACT_VERSIONS.join(", ")
        }.`,
        [{
          field: CONTRACT_VERSION_HEADER,
          code: CONTRACT_FIELD_CODES.invalidValue,
          message: `Use uma de: ${CONTRACT_VERSIONS.join(", ")}.`,
        }],
        { version: CURRENT_CONTRACT_VERSION, corsHeaders, requestId },
      ),
    };
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return {
      ok: false,
      version,
      response: contractErrorResponse(
        CONTRACT_ERROR_CODES.invalidJson,
        "Corpo da requisição não é um formulário válido",
        [],
        {
          version,
          corsHeaders,
          requestId,
          legacyMessage: legada(CONTRACT_ERROR_CODES.invalidJson),
        },
      ),
    };
  }

  const campos: Record<string, unknown> = {};
  for (const [chave, valor] of form.entries()) {
    if (typeof valor === "string") {
      campos[chave] = valor;
      continue;
    }
    const arquivo = valor as unknown as { name?: string; size?: number; type?: string };
    campos[chave] = {
      filename: typeof arquivo.name === "string" ? arquivo.name : "",
      size: typeof arquivo.size === "number" ? arquivo.size : 0,
      type: typeof arquivo.type === "string" ? arquivo.type : "",
    } satisfies ContractFileInfo;
  }

  const validado = validarContraContrato<T>(campos, z, contracts[version], version, {
    corsHeaders,
    requestId,
    legacyMessage: legada(CONTRACT_ERROR_CODES.validationFailed),
  });
  if (!validado.ok) return { ok: false, version, response: validado.response };
  return { ok: true, version, data: validado.data as T, form };
}
