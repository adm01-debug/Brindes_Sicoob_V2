// @vitest-environment node
//
// Ambiente `node`, não o `jsdom` padrão do repo: este arquivo exercita a
// runtime das edges (Request, FormData, File), e o `req.formData()` do jsdom
// não resolve — os três casos de multipart travavam em timeout.
// Contrato de entrada das edge functions: envelope único, 422 na v2, 400
// legado na v1 e negociação de versão.
//
// A suíte roda o MESMO módulo que a edge roda (`_shared/contract-envelope.ts`,
// sem dependência) e a MESMA especificação (`_shared/edge-contracts.ts`). O Zod
// entra por parâmetro: aqui é o da raiz (4.x), na edge é o 3.x que cada função
// importa. Por isso a tradução de issue é testada nas duas formas — a do Zod 4,
// com schema real, e a do Zod 3, com issues montadas à mão (o runtime do Deno
// não roda nesta suíte).

import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  CONTRACT_BODY_FIELD,
  CONTRACT_ERROR_CODES,
  CONTRACT_FIELD_CODES,
  CONTRACT_VERSION_HEADER,
  CONTRACT_VERSION_QUERY,
  CURRENT_CONTRACT_VERSION,
  DEFAULT_CONTRACT_VERSION,
  buildContractSchema,
  contractErrorResponse,
  contractFieldCode,
  contractFieldPath,
  legacyErrorBody,
  parseContractBody,
  parseContractFormData,
  parseContractText,
  resolveContractVersion,
  validarContraContrato,
  toContractFields,
  type ContractSpec,
  type ContractVersion,
  type ZodLikeIssue,
} from "../../supabase/functions/_shared/contract-envelope.ts";
import {
  EDGE_CONTRACT_EXEMPTIONS,
  EDGE_CONTRACT_LEGACY_MESSAGES,
  EDGE_CONTRACTS,
  EDGE_CONTRACTS_PENDENTES,
  TODOS_OS_CONTRATOS,
} from "../../supabase/functions/_shared/edge-contracts.ts";
import {
  camposAchatados,
  casosNegativos,
  payloadCompleto,
  payloadMinimo,
} from "./_contract-cases.ts";

const URL_FALSA = "https://projeto.supabase.co/functions/v1/endpoint";

function requisicao(
  body: unknown,
  opcoes: { version?: string; url?: string; textoCru?: string } = {},
): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opcoes.version !== undefined) headers[CONTRACT_VERSION_HEADER] = opcoes.version;
  return new Request(opcoes.url ?? URL_FALSA, {
    method: "POST",
    headers,
    body: opcoes.textoCru !== undefined ? opcoes.textoCru : JSON.stringify(body),
  });
}

// A bateria roda em TODO contrato escrito, inclusive o que a função ainda não
// aplica (EDGE_CONTRACTS_PENDENTES): a especificação fica provada antes de ser
// ligada ao endpoint.
const ENDPOINTS = Object.keys(TODOS_OS_CONTRATOS);


/**
 * `noUncheckedIndexedAccess` faz o índice de um Record devolver `| undefined`.
 * Em vez de espalhar `!` pelo arquivo, o acesso falha aqui com o nome do
 * endpoint — contrato que suma do registro vira erro legível, não `undefined`
 * silencioso no meio da asserção.
 */
function contratoDe(endpoint: string): Record<ContractVersion, ContractSpec> {
  const contratos = TODOS_OS_CONTRATOS[endpoint];
  if (!contratos) throw new Error(`contrato não declarado para ${endpoint}`);
  return contratos;
}

describe("negociação de versão do contrato", () => {
  it("sem cabeçalho fica na v1: é a resposta que trigger, cron e n8n já tratam", () => {
    const r = resolveContractVersion(requisicao({}));
    expect(r).toEqual({ version: "v1", requested: null, supported: true });
    expect(DEFAULT_CONTRACT_VERSION).toBe("v1");
  });

  it.each(["v1", "v2", "V2", " v2 "])("aceita a versão %s no cabeçalho", (pedida) => {
    const r = resolveContractVersion(requisicao({}, { version: pedida }));
    expect(r.supported).toBe(true);
    expect(r.version).toBe(pedida.trim().toLowerCase());
  });

  it("aceita a versão na query, para chamador sem controle de cabeçalho", () => {
    const r = resolveContractVersion(
      requisicao({}, { url: `${URL_FALSA}?${CONTRACT_VERSION_QUERY}=v2` }),
    );
    expect(r).toEqual({ version: "v2", requested: "v2", supported: true });
  });

  it("versão desconhecida não cai em silêncio no padrão", () => {
    const r = resolveContractVersion(requisicao({}, { version: "v99" }));
    expect(r.supported).toBe(false);
    expect(r.requested).toBe("v99");
  });

  it("recusa a versão desconhecida em 400, sem validar com o contrato errado", async () => {
    const r = await parseContractBody(
      requisicao(payloadMinimo(contratoDe("admin-audit-hook").v1), { version: "v3" }),
      z,
      contratoDe("admin-audit-hook"),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(400);
    const corpo = await r.response.json();
    expect(corpo.code).toBe(CONTRACT_ERROR_CODES.unsupportedVersion);
    expect(corpo.fields[0].field).toBe(CONTRACT_VERSION_HEADER);
    expect(corpo.message).toContain("v3");
  });
});

describe("envelope único de erro", () => {
  it("a v2 responde 422 com código, mensagem e lista de campos", async () => {
    const resposta = contractErrorResponse(
      CONTRACT_ERROR_CODES.validationFailed,
      "Falha de validação",
      [{ field: "event_type", code: CONTRACT_FIELD_CODES.required, message: "Required" }],
      { version: "v2", requestId: "req-1" },
    );
    expect(resposta.status).toBe(422);
    expect(resposta.headers.get("X-Contract-Version")).toBe("v2");
    expect(resposta.headers.get("Deprecation")).toBeNull();
    await expect(resposta.json()).resolves.toEqual({
      code: "validation_failed",
      message: "Falha de validação",
      fields: [{ field: "event_type", code: "required", message: "Required" }],
      contract_version: "v2",
      request_id: "req-1",
    });
  });

  it("a v1 mantém 400 e o corpo legado `{ error, details }`", async () => {
    const resposta = contractErrorResponse(
      CONTRACT_ERROR_CODES.validationFailed,
      "Falha de validação",
      [{ field: "event_type", code: CONTRACT_FIELD_CODES.required, message: "Required" }],
      { version: "v1" },
    );
    expect(resposta.status).toBe(400);
    expect(resposta.headers.get("X-Contract-Version")).toBe("v1");
    // v1 está em depreciação: o chamador é avisado pelo cabeçalho, não por
    // quebra de contrato.
    expect(resposta.headers.get("Deprecation")).toBe("true");
    expect(resposta.headers.get("X-Contract-Current-Version")).toBe(CURRENT_CONTRACT_VERSION);
    await expect(resposta.json()).resolves.toEqual({
      error: "Falha de validação",
      details: { event_type: ["Required"] },
    });
  });

  it("agrupa mensagens do mesmo campo no corpo legado", () => {
    expect(
      legacyErrorBody("x", [
        { field: "a", code: CONTRACT_FIELD_CODES.required, message: "m1" },
        { field: "a", code: CONTRACT_FIELD_CODES.invalid, message: "m2" },
        { field: "b", code: CONTRACT_FIELD_CODES.empty, message: "m3" },
      ]),
    ).toEqual({ error: "x", details: { a: ["m1", "m2"], b: ["m3"] } });
  });

  it("não inventa `details` quando não há campo", () => {
    expect(legacyErrorBody("x")).toEqual({ error: "x" });
  });

  it("JSON malformado segue 400 nas duas versões: a requisição é que está errada", async () => {
    for (const version of ["v1", "v2"] as ContractVersion[]) {
      const r = await parseContractBody(
        requisicao(null, { version, textoCru: "{isso não é json" }),
        z,
        contratoDe("admin-audit-hook"),
      );
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.response.status).toBe(400);
      const corpo = await r.response.json();
      if (version === "v2") expect(corpo.code).toBe(CONTRACT_ERROR_CODES.invalidJson);
      else expect(corpo.error).toContain("JSON");
    }
  });

  it("corpo vazio é recusado, salvo onde o endpoint aceita (cron sem corpo)", async () => {
    const semCorpo = () =>
      new Request(URL_FALSA, { method: "POST", headers: { [CONTRACT_VERSION_HEADER]: "v2" } });

    const recusado = await parseContractBody(semCorpo(), z, contratoDe("admin-audit-hook"));
    expect(recusado.ok).toBe(false);
    if (!recusado.ok) {
      expect(recusado.response.status).toBe(400);
      await expect(recusado.response.json()).resolves.toMatchObject({
        code: CONTRACT_ERROR_CODES.emptyBody,
      });
    }

    const aceito = await parseContractBody(
      semCorpo(),
      z,
      contratoDe("inbound-webhook-processor"),
      { allowEmptyBody: true },
    );
    expect(aceito.ok).toBe(true);
  });
});

describe("tradução das issues do Zod em campos", () => {
  it("monta o caminho do campo com objeto aninhado e índice de lista", () => {
    expect(contractFieldPath(undefined)).toBe(CONTRACT_BODY_FIELD);
    expect(contractFieldPath([])).toBe(CONTRACT_BODY_FIELD);
    expect(contractFieldPath(["metadata", "origin"])).toBe("metadata.origin");
    expect(contractFieldPath(["items", 0, "sku"])).toBe("items[0].sku");
  });

  // Formas do Zod 3 (o que a edge produz hoje em Deno). Montadas à mão porque
  // esta suíte roda com o Zod 4 da raiz; o normalizador aceita as duas.
  it.each([
    [{ code: "invalid_type", received: "undefined", path: ["a"] }, CONTRACT_FIELD_CODES.required],
    [{ code: "invalid_type", received: "number", path: ["a"] }, CONTRACT_FIELD_CODES.invalidType],
    [{ code: "too_small", type: "string", minimum: 1, path: ["a"] }, CONTRACT_FIELD_CODES.empty],
    [{ code: "too_small", type: "string", minimum: 5, path: ["a"] }, CONTRACT_FIELD_CODES.tooShort],
    [{ code: "too_small", type: "number", minimum: 0, path: ["a"] }, CONTRACT_FIELD_CODES.tooSmall],
    [{ code: "too_big", type: "string", maximum: 10, path: ["a"] }, CONTRACT_FIELD_CODES.tooLong],
    [{ code: "too_big", type: "number", maximum: 4, path: ["a"] }, CONTRACT_FIELD_CODES.tooLarge],
    [{ code: "invalid_string", validation: "uuid", path: ["a"] }, CONTRACT_FIELD_CODES.invalidFormat],
    [{ code: "invalid_enum_value", path: ["a"] }, CONTRACT_FIELD_CODES.invalidValue],
    [{ code: "invalid_literal", path: ["a"] }, CONTRACT_FIELD_CODES.invalidValue],
    [{ code: "custom", path: ["a"] }, CONTRACT_FIELD_CODES.invalid],
  ] as Array<[ZodLikeIssue, string]>)("Zod 3: %o vira %s", (issue, esperado) => {
    expect(contractFieldCode(issue)).toBe(esperado);
  });

  // Formas do Zod 4 (renomeou `invalid_string`→`invalid_format`,
  // `invalid_enum_value`→`invalid_value` e `type`→`origin`).
  it.each([
    [{ code: "invalid_format", format: "uuid", path: ["a"] }, CONTRACT_FIELD_CODES.invalidFormat],
    [{ code: "invalid_value", path: ["a"] }, CONTRACT_FIELD_CODES.invalidValue],
    [{ code: "too_small", origin: "string", minimum: 1, path: ["a"] }, CONTRACT_FIELD_CODES.empty],
    [{ code: "too_big", origin: "array", maximum: 2, path: ["a"] }, CONTRACT_FIELD_CODES.tooLong],
  ] as Array<[ZodLikeIssue, string]>)("Zod 4: %o vira %s", (issue, esperado) => {
    expect(contractFieldCode(issue)).toBe(esperado);
  });

  // Forma defensiva, não emitida pelo Zod 4.6.7 desta máquina (a issue dele traz
  // só expected/code/path/message): fica coberta porque outra minor, ou o Zod 3,
  // podem trazer `input`.
  it("aceita `input: undefined` como campo ausente, sem o corpo em mãos", () => {
    expect(contractFieldCode({ code: "invalid_type", input: undefined, path: ["a"] })).toBe(
      CONTRACT_FIELD_CODES.required,
    );
  });

  it("com o corpo em mãos, separa campo ausente de campo com tipo errado", () => {
    // No Zod 4 as duas falhas geram a MESMA issue; sem olhar o corpo, campo
    // ausente sairia como `invalid_type` aqui e como `required` na edge (Zod 3).
    const issue: ZodLikeIssue = { code: "invalid_type", path: ["event_type"], expected: "string" };
    expect(contractFieldCode(issue, { valor: {} })).toBe(CONTRACT_FIELD_CODES.required);
    expect(contractFieldCode(issue, { valor: { event_type: 42 } })).toBe(
      CONTRACT_FIELD_CODES.invalidType,
    );
    // `null` explícito é campo presente com tipo errado, não campo ausente.
    expect(contractFieldCode(issue, { valor: { event_type: null } })).toBe(
      CONTRACT_FIELD_CODES.invalidType,
    );
    // Caminho aninhado e índice de lista também são resolvidos no corpo.
    const emLista: ZodLikeIssue = { code: "invalid_type", path: ["items", 0, "sku"] };
    expect(contractFieldCode(emLista, { valor: { items: [{}] } })).toBe(
      CONTRACT_FIELD_CODES.required,
    );
    expect(contractFieldCode(emLista, { valor: { items: [{ sku: 1 }] } })).toBe(
      CONTRACT_FIELD_CODES.invalidType,
    );
  });

  it("abre uma entrada por chave desconhecida", () => {
    expect(
      toContractFields([
        { code: "unrecognized_keys", keys: ["x", "y"], path: [], message: "chave não prevista" },
      ]),
    ).toEqual([
      { field: "x", code: "unknown_field", message: "chave não prevista" },
      { field: "y", code: "unknown_field", message: "chave não prevista" },
    ]);
  });

  it("nunca devolve campo sem mensagem", () => {
    expect(toContractFields([{ code: "custom", path: ["a"] }])).toEqual([
      { field: "a", code: "invalid", message: "Valor inválido" },
    ]);
    expect(toContractFields([])).toEqual([]);
    expect(toContractFields(null)).toEqual([]);
  });
});

describe.each(ENDPOINTS)("contrato do endpoint %s", (endpoint) => {
  const contratos = contratoDe(endpoint);

  it("declara v1 e v2, e só a v2 recusa chave desconhecida", () => {
    expect(contratos.v1.version).toBe("v1");
    expect(contratos.v2.version).toBe("v2");
    expect(contratos.v1.unknownKeys).toBe("strip");
    expect(contratos.v2.unknownKeys).toBe("reject");
    // A v2 pode endurecer: teto de tamanho, `uuid`/`email`/`enum`, campo novo
    // obrigatório. O que ela NÃO pode é deixar de aceitar entrada que a v1
    // aceita sem dizer, nem tornar opcional o que a v1 exige — aí o handler
    // receberia menos do que precisa. Campo retirado de propósito vai em
    // `camposRetirados`, para que a retirada seja decisão escrita e não
    // esquecimento.
    const nomesV1 = contratos.v1.fields.map((f) => f.name).sort();
    const retirados = contratos.v2.camposRetirados ?? [];
    for (const nome of retirados) {
      expect(
        nomesV1,
        `${endpoint}: ${nome} está em camposRetirados mas a v1 não o declara`,
      ).toContain(nome);
    }
    const nomesV2 = [...contratos.v2.fields.map((f) => f.name), ...retirados].sort();
    expect(nomesV2).toEqual(nomesV1);
    for (const campoV1 of contratos.v1.fields) {
      if (retirados.includes(campoV1.name)) continue;
      const campoV2 = contratos.v2.fields.find((f) => f.name === campoV1.name);
      expect(campoV2, `${endpoint}.${campoV1.name} sumiu da v2`).toBeDefined();
      if (campoV1.required) {
        // Exigido na v1 e opcional na v2 seria afrouxar justamente onde o
        // handler conta com o campo.
        expect(campoV2?.required, `${endpoint}.${campoV1.name}`).toBe(true);
      }
    }
  });

  it.each(["v1", "v2"] as ContractVersion[])("aceita o payload mínimo na %s", async (version) => {
    const r = await parseContractBody(
      requisicao(payloadMinimo(contratos[version]), { version }),
      z,
      contratos,
      { allowEmptyBody: true },
    );
    if (!r.ok) {
      throw new Error(`payload mínimo recusado: ${await r.response.clone().text()}`);
    }
    expect(r.version).toBe(version);
  });

  it.each(["v1", "v2"] as ContractVersion[])("aceita o payload completo na %s", async (version) => {
    const r = await parseContractBody(
      requisicao(payloadCompleto(contratos[version]), { version }),
      z,
      contratos,
      { allowEmptyBody: true },
    );
    if (!r.ok) {
      throw new Error(`payload completo recusado: ${await r.response.clone().text()}`);
    }
  });

  it("v1 descarta chave desconhecida e v2 a recusa com unknown_field", async () => {
    const comExtra = { ...payloadMinimo(contratos.v1), campo_que_nao_existe: "x" };

    const naV1 = await parseContractBody(requisicao(comExtra, { version: "v1" }), z, contratos, {
      allowEmptyBody: true,
    });
    expect(naV1.ok).toBe(true);
    if (naV1.ok) expect(naV1.data).not.toHaveProperty("campo_que_nao_existe");

    const naV2 = await parseContractBody(requisicao(comExtra, { version: "v2" }), z, contratos, {
      allowEmptyBody: true,
    });
    expect(naV2.ok).toBe(false);
    if (naV2.ok) return;
    expect(naV2.response.status).toBe(422);
    const corpo = await naV2.response.json();
    expect(corpo.fields).toContainEqual(
      expect.objectContaining({ field: "campo_que_nao_existe", code: "unknown_field" }),
    );
  });

  const negativos = casosNegativos(contratos.v2);
  // A v1 pode ser mais frouxa de propósito (o admin-audit-hook aceita `metadata`
  // de qualquer tipo porque o banco já gravava assim), então o caso negativo da
  // v1 sai da especificação da v1 — reaproveitar o da v2 cobraria da v1 um rigor
  // que ela nunca teve.
  const negativosV1 = casosNegativos(contratos.v1);

  it("gera caso negativo para todo campo da especificação", () => {
    // Guarda contra contrato que passe a aceitar tudo sem ninguém notar.
    expect(negativos.length).toBeGreaterThan(0);
    for (const field of contratos.v2.fields) {
      if (field.kind === "unknown") continue;
      expect(negativos.some((c) => c.campoEsperado === field.name)).toBe(true);
    }
  });

  it.each(negativos.map((c) => [c.nome, c] as const))(
    "recusa em 422 com campo e código certos — %s",
    async (_nome, caso) => {
      const r = await parseContractBody(requisicao(caso.payload, { version: "v2" }), z, contratos, {
        allowEmptyBody: true,
      });
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.response.status).toBe(422);
      const corpo = await r.response.json();
      expect(corpo.code).toBe(CONTRACT_ERROR_CODES.validationFailed);
      expect(corpo.contract_version).toBe("v2");
      expect(Array.isArray(corpo.fields)).toBe(true);
      const doCampo = corpo.fields.filter(
        (f: { field: string }) => f.field === caso.campoEsperado,
      );
      expect(doCampo, `nenhum campo ${caso.campoEsperado} em ${JSON.stringify(corpo.fields)}`)
        .not.toHaveLength(0);
      expect(caso.codigosAceitos).toContain(doCampo[0].code);
    },
  );

  it.each(negativosV1.map((c) => [c.nome, c] as const))(
    "na v1 o payload inválido segue em 400 legado, com o campo em details — %s",
    async (_nome, caso) => {
      const r = await parseContractBody(requisicao(caso.payload, { version: "v1" }), z, contratos, {
        allowEmptyBody: true,
      });
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.response.status).toBe(400);
      const corpo = await r.response.json();
      expect(typeof corpo.error).toBe("string");
      expect(corpo.code).toBeUndefined();
      expect(corpo.details).toHaveProperty(caso.campoEsperado);
    },
  );

  it("corpo que não é objeto é recusado apontando o corpo inteiro", async () => {
    for (const corpoInvalido of ["sou texto", 42, true, [1, 2]]) {
      const r = await parseContractBody(
        requisicao(corpoInvalido, { version: "v2" }),
        z,
        contratos,
        { allowEmptyBody: true },
      );
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.response.status).toBe(422);
      const corpo = await r.response.json();
      expect(corpo.fields.map((f: { field: string }) => f.field)).toContain(CONTRACT_BODY_FIELD);
    }
  });
});

describe("especificação do webhook-dispatcher continua a mesma que a função aplica", () => {
  // O dispatcher é chamado por trigger de banco; endurecer a forma aqui sem
  // querer quebraria a entrega de pedido/orçamento em produção.
  const schema = buildContractSchema(z, contratoDe("webhook-dispatcher").v1);

  it("aceita o corpo que o trigger envia: só event e payload", () => {
    expect(schema.safeParse({ event: "quote.created", payload: { id: 1 } }).success).toBe(true);
  });

  it("recusa event vazio, como o BodySchema original já recusava", () => {
    expect(schema.safeParse({ event: "" }).success).toBe(false);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it("mantém o intervalo de retry_after_attempt em 0..4", () => {
    for (const valor of [0, 4]) {
      expect(schema.safeParse({ event: "e", retry_after_attempt: valor }).success).toBe(true);
    }
    for (const valor of [-1, 5, 1.5]) {
      expect(schema.safeParse({ event: "e", retry_after_attempt: valor }).success).toBe(false);
    }
  });

  it("aceita payload nulo, como z.unknown().optional() aceitava", () => {
    expect(schema.safeParse({ event: "e", payload: null }).success).toBe(true);
  });
});

describe("retrocompatibilidade da v1: a mensagem de erro também", () => {
  // Status igual não basta: consumidor que casa o texto (n8n, Bitrix) deixaria
  // de reconhecer o erro se a mensagem mudasse.
  it.each([
    ["webhook-dispatcher", "Invalid body"],
    ["admin-audit-hook", "request_failed"],
  ])("%s responde `%s` na v1, como antes do contrato", async (endpoint, textoLegado) => {
    const contratos = contratoDe(endpoint);
    const legadas = EDGE_CONTRACT_LEGACY_MESSAGES[endpoint];
    expect(legadas, `faltou mensagem legada para ${endpoint}`).toBeDefined();

    // Campo obrigatório ausente, JSON malformado e corpo vazio caíam todos no
    // mesmo texto antes do contrato.
    const invalidos: Array<{ nome: string; req: Request }> = [
      { nome: "campo obrigatório ausente", req: requisicao({}) },
      { nome: "JSON malformado", req: requisicao(null, { textoCru: "{nao-json" }) },
      {
        nome: "corpo vazio",
        req: new Request(URL_FALSA, { method: "POST" }),
      },
    ];
    for (const { nome, req } of invalidos) {
      const r = await parseContractBody(req, z, contratos, { legacyMessages: legadas });
      expect(r.ok, nome).toBe(false);
      if (r.ok) continue;
      expect(r.response.status, nome).toBe(400);
      const corpo = await r.response.json();
      expect(corpo.error, nome).toBe(textoLegado);
    }
  });

  it("a v2 do mesmo endpoint não usa a mensagem legada", async () => {
    const r = await parseContractBody(requisicao({}, { version: "v2" }), z, contratoDe("webhook-dispatcher"), {
      legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["webhook-dispatcher"],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const corpo = await r.response.json();
    expect(corpo.message).not.toBe("Invalid body");
    expect(corpo.code).toBe(CONTRACT_ERROR_CODES.validationFailed);
  });

  it("a v1 do admin-audit-hook não endurece o que o banco já aceitava", async () => {
    // Antes não havia schema: valor longo e `metadata` fora de objeto eram
    // gravados. Recusar agora deixaria ação administrativa sem auditoria.
    const r = await parseContractBody(
      requisicao({
        event_type: "UPDATE",
        entity_type: "PRODUCT",
        entity_id: "x".repeat(250),
        metadata: "texto solto",
      }),
      z,
      contratoDe("admin-audit-hook"),
      { legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["admin-audit-hook"] },
    );
    expect(r.ok, r.ok ? "" : await r.response.clone().text()).toBe(true);
  });

  it("a v2 do admin-audit-hook aplica teto e exige metadata objeto", async () => {
    const r = await parseContractBody(
      requisicao(
        {
          event_type: "UPDATE",
          entity_type: "PRODUCT",
          entity_id: "x".repeat(250),
          metadata: "texto solto",
        },
        { version: "v2" },
      ),
      z,
      contratoDe("admin-audit-hook"),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(422);
    const corpo = await r.response.json();
    const campos = corpo.fields.map((f: { field: string }) => f.field);
    expect(campos).toContain("entity_id");
    expect(campos).toContain("metadata");
  });
});

describe("montagem do schema a partir da especificação", () => {
  it("recusa enum sem valores na montagem, não a cada requisição", () => {
    // `z.enum([])` não lança e recusa TODO valor: o endpoint quebraria inteiro
    // em produção sem sinal nenhum no build.
    expect(() =>
      buildContractSchema(z, {
        endpoint: "x",
        version: "v2",
        unknownKeys: "reject",
        fields: [{ name: "status", kind: "enum", required: true }],
      })
    ).toThrow(/enum sem valores/);
  });

  it("lista sem item declarado aceita valor escalar em vez de apagar o conteúdo", () => {
    const schema = buildContractSchema(z, {
      endpoint: "x",
      version: "v2",
      unknownKeys: "reject",
      fields: [{ name: "tags", kind: "array", required: false }],
    });
    expect(schema.safeParse({ tags: ["a", "b"] }).success).toBe(true);
    const comObjetos = schema.safeParse({ tags: [{ id: 1 }] });
    expect(comObjetos.success).toBe(true);
    // O conteúdo de cada item não pode sumir no caminho.
    if (comObjetos.success) expect(comObjetos.data.tags).toEqual([{ id: 1 }]);
  });

  it("v2 recusa chave desconhecida também dentro de objeto e de item de lista", () => {
    const schema = buildContractSchema(z, {
      endpoint: "x",
      version: "v2",
      unknownKeys: "reject",
      fields: [
        {
          name: "destino",
          kind: "object",
          required: true,
          fields: [{ name: "email", kind: "email", required: true }],
        },
        {
          name: "itens",
          kind: "array",
          required: false,
          fields: [{ name: "sku", kind: "string", required: true, min: 1 }],
        },
      ],
    });
    expect(schema.safeParse({ destino: { email: "a@b.com" } }).success).toBe(true);
    // Antes o objeto aninhado era `z.object(...)` sem strict: a chave extra
    // sumia em silêncio e o handler gravava dado incompleto achando que passou.
    const comExtraDentro = schema.safeParse({ destino: { email: "a@b.com", extra: 1 } });
    expect(comExtraDentro.success).toBe(false);
    const noItem = schema.safeParse({
      destino: { email: "a@b.com" },
      itens: [{ sku: "a", zz: 1 }],
    });
    expect(noItem.success).toBe(false);
  });

  it("v1 continua descartando chave desconhecida dentro de objeto", () => {
    const schema = buildContractSchema(z, {
      endpoint: "x",
      version: "v1",
      unknownKeys: "strip",
      fields: [
        {
          name: "destino",
          kind: "object",
          required: true,
          fields: [{ name: "email", kind: "email", required: true }],
        },
      ],
    });
    const r = schema.safeParse({ destino: { email: "a@b.com", extra: 1 } });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.destino).toEqual({ email: "a@b.com" });
  });

  it("o gerador cobre sub-campo de objeto e campo de item de lista", async () => {
    const spec = {
      endpoint: "x",
      version: "v2" as const,
      unknownKeys: "reject" as const,
      fields: [
        {
          name: "destino",
          kind: "object" as const,
          required: true,
          fields: [{ name: "email", kind: "email" as const, required: true }],
        },
        {
          name: "itens",
          kind: "array" as const,
          required: false,
          fields: [{ name: "sku", kind: "string" as const, required: true, min: 1 }],
        },
      ],
    };
    expect(camposAchatados(spec.fields).map((c) => c.caminho)).toEqual([
      "destino",
      "destino.email",
      "itens",
      "itens[0].sku",
    ]);
    const casos = casosNegativos(spec);
    expect(casos.some((c) => c.campoEsperado === "destino.email")).toBe(true);
    expect(casos.some((c) => c.campoEsperado === "itens[0].sku")).toBe(true);

    // E os casos gerados de fato reprovam, apontando o sub-campo.
    const schema = buildContractSchema(z, spec);
    for (const caso of casos) {
      const r = schema.safeParse(caso.payload);
      expect(r.success, `${caso.nome} deveria reprovar`).toBe(false);
      if (r.success) continue;
      const campos = toContractFields(r.error.issues, { valor: caso.payload });
      const doCampo = campos.filter((f) => f.field === caso.campoEsperado);
      expect(doCampo, `${caso.nome}: ${JSON.stringify(campos)}`).not.toHaveLength(0);
      expect(caso.codigosAceitos, caso.nome).toContain(doCampo[0]?.code);
    }
  });
});

describe("isenções declaradas", () => {
  it("toda isenção diz o motivo e cita a evidência", () => {
    for (const [endpoint, isencao] of Object.entries(EDGE_CONTRACT_EXEMPTIONS)) {
      expect(isencao.motivo.length, endpoint).toBeGreaterThan(40);
      expect(isencao.evidencia, endpoint).toMatch(/^supabase\/functions\/.+:\d+/);
      // Endpoint isento não pode ter contrato de campos: seria contradição.
      expect(EDGE_CONTRACTS[endpoint]).toBeUndefined();
      expect(EDGE_CONTRACTS_PENDENTES[endpoint]).toBeUndefined();
    }
  });
});

// ---------------------------------------------------------------------------
// Entradas para quem não pode usar `parseContractBody`
//
// `webhook-inbound` confere o HMAC sobre os bytes originais e
// `quote-price-attestation` lê com teto de tamanho: os dois precisam validar
// DEPOIS da própria leitura. `secure-upload` e `sicoob-document-ingest`
// recebem `multipart/form-data`. Sem estas três entradas, esses quatro
// endpoints ficariam sem validação por schema — que é o furo que elas fecham.
// ---------------------------------------------------------------------------

const SPEC_DE_PROVA: Record<ContractVersion, ContractSpec> = {
  v1: {
    endpoint: "prova",
    version: "v1",
    unknownKeys: "strip",
    fields: [
      { name: "nome", kind: "string", required: true },
      { name: "extra", kind: "unknown", required: false },
    ],
  },
  v2: {
    endpoint: "prova",
    version: "v2",
    unknownKeys: "reject",
    fields: [
      { name: "nome", kind: "string", required: true, min: 1, max: 10 },
      { name: "extra", kind: "unknown", required: false },
    ],
  },
};

const LEGADAS_DE_PROVA = {
  validation_failed: "corpo_invalido",
  invalid_json: "json_ruim",
  empty_body: "json_ruim",
} as const;

function pedido(version?: ContractVersion, corpo = ""): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (version) headers[CONTRACT_VERSION_HEADER] = version;
  return new Request("https://exemplo.test/prova", {
    method: "POST",
    headers,
    body: corpo || undefined,
  });
}

describe("validarContraContrato: valida corpo já desserializado", () => {
  it("aprova o que a spec aceita e devolve os dados tipados", () => {
    const r = validarContraContrato<{ nome: string }>(
      { nome: "ok" },
      z,
      SPEC_DE_PROVA.v2,
      "v2",
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.nome).toBe("ok");
  });

  it("recusa com o mesmo envelope de campo do parseContractBody", async () => {
    const r = validarContraContrato({ nome: 123 }, z, SPEC_DE_PROVA.v2, "v2");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(422);
    const corpo = await r.response.json();
    expect(corpo.code).toBe(CONTRACT_ERROR_CODES.validationFailed);
    expect(corpo.fields[0]).toMatchObject({
      field: "nome",
      code: CONTRACT_FIELD_CODES.invalidType,
    });
  });

  it("honra a mensagem legada quando a versão é a v1", async () => {
    const r = validarContraContrato({}, z, SPEC_DE_PROVA.v1, "v1", {
      legacyMessage: LEGADAS_DE_PROVA.validation_failed,
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(400);
    expect((await r.response.json()).error).toBe("corpo_invalido");
  });
});

describe("parseContractText: valida corpo lido pela própria função", () => {
  it("aceita o texto que a função já tinha em mãos, sem tocar no stream", () => {
    const req = pedido("v2");
    const r = parseContractText<{ nome: string }>(
      '{"nome":"ok"}',
      req,
      z,
      SPEC_DE_PROVA,
      { legacyMessages: LEGADAS_DE_PROVA },
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.nome).toBe("ok");
    // O corpo do Request continua intocado: é isso que permite conferir o HMAC
    // sobre os bytes originais antes de validar.
    expect(req.bodyUsed).toBe(false);
  });

  it("recusa JSON quebrado com o texto legado na v1 e 400", async () => {
    const r = parseContractText("{isso nao e json", pedido("v1"), z, SPEC_DE_PROVA, {
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(400);
    expect((await r.response.json()).error).toBe("json_ruim");
  });

  it("recusa JSON quebrado com o envelope corrente na v2", async () => {
    const r = parseContractText("{isso nao e json", pedido("v2"), z, SPEC_DE_PROVA, {
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.status).toBe(400);
    expect((await r.response.json()).code).toBe(CONTRACT_ERROR_CODES.invalidJson);
  });

  it("texto vazio é recusado por padrão e aceito com allowEmptyBody", () => {
    const recusado = parseContractText("", pedido("v2"), z, SPEC_DE_PROVA);
    expect(recusado.ok).toBe(false);

    const comVazio: Record<ContractVersion, ContractSpec> = {
      v1: { ...SPEC_DE_PROVA.v1, fields: [] },
      v2: { ...SPEC_DE_PROVA.v2, fields: [] },
    };
    const aceito = parseContractText("   ", pedido("v2"), z, comVazio, {
      allowEmptyBody: true,
    });
    expect(aceito.ok).toBe(true);
  });

  it("falha de validação vira 422 na v2 e 400 legado na v1, pelo mesmo texto", async () => {
    const v2 = parseContractText('{"nome":""}', pedido("v2"), z, SPEC_DE_PROVA, {
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(v2.ok).toBe(false);
    if (!v2.ok) {
      expect(v2.response.status).toBe(422);
      const corpo = await v2.response.json();
      expect(corpo.fields[0].field).toBe("nome");
      expect(corpo.fields[0].code).toBe(CONTRACT_FIELD_CODES.empty);
    }

    // O mesmo texto na v1 passa, porque a v1 não tem `min`: é a regra de não
    // endurecer a versão que os chamadores antigos usam.
    const v1 = parseContractText('{"nome":""}', pedido("v1"), z, SPEC_DE_PROVA, {
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(v1.ok).toBe(true);
  });

  it("recusa versão inexistente antes de olhar o texto", async () => {
    const req = new Request("https://exemplo.test/prova", {
      method: "POST",
      headers: { [CONTRACT_VERSION_HEADER]: "v9" },
    });
    const r = parseContractText("{}", req, z, SPEC_DE_PROVA);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    const corpo = await r.response.json();
    expect(corpo.code).toBe(CONTRACT_ERROR_CODES.unsupportedVersion);
    expect(corpo.fields[0].field).toBe(CONTRACT_VERSION_HEADER);
  });
});

describe("parseContractFormData: valida os campos de um multipart", () => {
  const SPEC_UPLOAD: Record<ContractVersion, ContractSpec> = {
    v1: {
      endpoint: "upload-prova",
      version: "v1",
      unknownKeys: "strip",
      fields: [
        { name: "orderId", kind: "unknown", required: false },
        {
          name: "file",
          kind: "object",
          required: false,
          fields: [
            { name: "filename", kind: "string", required: true },
            { name: "size", kind: "int", required: true },
            { name: "type", kind: "string", required: true },
          ],
        },
      ],
    },
    v2: {
      endpoint: "upload-prova",
      version: "v2",
      unknownKeys: "reject",
      fields: [
        { name: "orderId", kind: "uuid", required: true },
        {
          name: "file",
          kind: "object",
          required: true,
          fields: [
            { name: "filename", kind: "string", required: true, min: 1, max: 255 },
            { name: "size", kind: "int", required: true, min: 1, max: 32 },
            { name: "type", kind: "string", required: true, min: 1 },
          ],
        },
      ],
    },
  };

  function formulario(campos: Record<string, string | File>, version?: ContractVersion) {
    const form = new FormData();
    for (const [chave, valor] of Object.entries(campos)) form.append(chave, valor);
    const headers: Record<string, string> = {};
    if (version) headers[CONTRACT_VERSION_HEADER] = version;
    return new Request("https://exemplo.test/upload", { method: "POST", headers, body: form });
  }

  const arquivo = () =>
    new File([new Uint8Array(12)], "arte.png", { type: "image/png" });

  it("descreve cada arquivo por nome, tamanho e tipo, sem ler os bytes", async () => {
    const r = await parseContractFormData<{
      orderId: string;
      file: { filename: string; size: number; type: string };
    }>(
      formulario({ orderId: "0b4a1f3e-2c5d-4a6b-8e7f-9a0b1c2d3e4f", file: arquivo() }, "v2"),
      z,
      SPEC_UPLOAD,
    );
    expect(r.ok).toBe(true);
    if (!r.ok || !r.data) return;
    expect(r.data.file).toEqual({ filename: "arte.png", size: 12, type: "image/png" });
    // O FormData volta no resultado: o handler pega os bytes sem reler o stream.
    expect(r.form?.get("file")).toBeInstanceOf(File);
  });

  it("recusa campo de texto inválido com o campo nomeado no envelope", async () => {
    const r = await parseContractFormData(
      formulario({ orderId: "nao-e-uuid", file: arquivo() }, "v2"),
      z,
      SPEC_UPLOAD,
    );
    expect(r.ok).toBe(false);
    expect(r.response).toBeDefined();
    if (!r.response) return;
    const corpo = await r.response.json();
    expect(corpo.code).toBe(CONTRACT_ERROR_CODES.validationFailed);
    expect(corpo.fields.map((f: { field: string }) => f.field)).toContain("orderId");
  });

  it("recusa arquivo acima do teto pelo sub-campo size", async () => {
    const grande = new File([new Uint8Array(64)], "grande.png", { type: "image/png" });
    const r = await parseContractFormData(
      formulario({ orderId: "0b4a1f3e-2c5d-4a6b-8e7f-9a0b1c2d3e4f", file: grande }, "v2"),
      z,
      SPEC_UPLOAD,
    );
    expect(r.ok).toBe(false);
    expect(r.response).toBeDefined();
    if (!r.response) return;
    const corpo = await r.response.json();
    expect(corpo.fields[0]).toMatchObject({
      field: "file.size",
      code: CONTRACT_FIELD_CODES.tooLarge,
    });
  });

  it("na v1 o mesmo formulário frouxo continua passando", async () => {
    const r = await parseContractFormData(
      formulario({ orderId: "nao-e-uuid" }, "v1"),
      z,
      SPEC_UPLOAD,
    );
    expect(r.ok).toBe(true);
  });

  it("corpo que não é formulário vira recusa, com o texto legado na v1", async () => {
    const req = new Request("https://exemplo.test/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"nao":"e form"}',
    });
    const r = await parseContractFormData(req, z, SPEC_UPLOAD, {
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(r.ok).toBe(false);
    expect(r.response).toBeDefined();
    if (!r.response) return;
    expect(r.response.status).toBe(400);
    expect((await r.response.json()).error).toBe("json_ruim");
  });
});

describe("rastro da requisição sobrevive às duas versões", () => {
  it("a v1 mantém o corpo legado e ganha o id no cabeçalho", async () => {
    const r = parseContractText("{}", pedido("v1"), z, SPEC_DE_PROVA, {
      requestId: "req-abc-123",
      legacyMessages: LEGADAS_DE_PROVA,
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.headers.get("X-Request-Id")).toBe("req-abc-123");
    // O corpo da v1 continua sem campo novo: é o que a mantém legada.
    const corpo = await r.response.json();
    expect(Object.keys(corpo).sort()).toEqual(["details", "error"]);
  });

  it("a v2 traz o id no corpo e no cabeçalho", async () => {
    const r = parseContractText("{}", pedido("v2"), z, SPEC_DE_PROVA, {
      requestId: "req-abc-123",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.headers.get("X-Request-Id")).toBe("req-abc-123");
    expect((await r.response.json()).request_id).toBe("req-abc-123");
  });

  it("sem id não inventa cabeçalho", () => {
    const r = parseContractText("{}", pedido("v2"), z, SPEC_DE_PROVA);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.response.headers.has("X-Request-Id")).toBe(false);
  });
});
