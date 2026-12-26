// Catraca: nenhuma edge function NOVA pode ler o corpo da requisição sem
// validar por schema.
//
// O repo tem dívida: funções que leem `req.json()` e confiam em cast. Essa
// dívida fica medida em `.edge-contract-baseline.json` e só pode diminuir.
// Função fora da linha de base que leia corpo sem schema reprova aqui — é o que
// garante, daqui para a frente, que nenhum endpoint fique sem validação.
//
// Para regerar a linha de base depois de quitar dívida:
//   CONTRACT_BASELINE_UPDATE=1 npx vitest run tests/contract/edge-contract-coverage.test.ts

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EDGE_CONTRACT_EXEMPTIONS,
  EDGE_CONTRACTS,
  EDGE_CONTRACTS_PENDENTES,
} from "../../supabase/functions/_shared/edge-contracts.ts";

const RAIZ = "supabase/functions";
const ARQUIVO_BASELINE = ".edge-contract-baseline.json";

// Os ajudantes compartilhados leem o corpo por dentro, então contam como
// leitura: sem isso, trocar `req.json()` por `parseContractBody` faria a função
// sumir da medição em vez de aparecer como validada.
//
// O nome do parâmetro não é fixo no repo (`req`, `request`, `_req`) e há quem
// leia por `req.clone().json()`; um `\breq\.` cru deixava a função nova passar
// verde sem validação nenhuma.
/** Leitura do corpo da requisição, em qualquer forma usada no repo. */
// O `(?<!function )` separa CHAMAR de DECLARAR: `quote-price-attestation/contract.ts`
// exporta o próprio `readBoundedBody`, e sem isso a declaração contava como
// leitura de corpo, marcando a pasta como sem validação mesmo depois do contrato.
const LE_CORPO =
  /\b\w*[Rr]eq\w*\.(clone\(\)\.)?(json|text|formData|arrayBuffer)\s*\(|(?<!function )\b(?:readLimitedBody|readBoundedBody|decodeLimitedBody)\s*\(|\bsafeParseBody\s*[<(]|\bparseBodyWithSchema\s*[<(]|\bparseContractBody\s*[<(]/;
/**
 * Validação por schema: Zod direto ou pelos ajudantes compartilhados. O `[<(]`
 * não é detalhe: `parseContractBody<CorpoDeDespacho>(` tem parâmetro de tipo e
 * um `\(` cru deixaria passar a função como não validada.
 */
const VALIDA_COM_SCHEMA =
  /\bsafeParse\s*\(|\bparseBodyWithSchema\s*[<(]|\bparseContractBody\s*[<(]|\bparseContractText\s*[<(]|\bparseContractFormData\s*[<(]|\bvalidarContraContrato\s*[<(]/;

function arquivosDaFuncao(dir: string): string[] {
  const saida: string[] = [];
  for (const entrada of readdirSync(dir)) {
    if (entrada.startsWith(".") || entrada === "node_modules") continue;
    const caminho = join(dir, entrada);
    if (statSync(caminho).isDirectory()) {
      saida.push(...arquivosDaFuncao(caminho));
    } else if (entrada.endsWith(".ts") && !/\.test\.ts$|_test\.ts$/.test(entrada)) {
      saida.push(caminho);
    }
  }
  return saida;
}

interface Medida {
  nome: string;
  leCorpo: boolean;
  validaComSchema: boolean;
  evidencia: string;
}

function medir(): Medida[] {
  const medidas: Medida[] = [];
  for (const entrada of readdirSync(RAIZ).sort()) {
    if (entrada.startsWith("_") || entrada.startsWith(".")) continue;
    const dir = join(RAIZ, entrada);
    if (!statSync(dir).isDirectory()) continue;
    // `mcp-server` tem deno.json próprio e é conferido por `deno check`.
    if (entrada === "mcp-server") continue;

    // Medição por ARQUIVO, não por pasta: agregar com OR deixava um
    // `safeParse` sobre resposta de API num arquivo irmão marcar a função
    // inteira como validada, com o corpo seguindo sem schema nenhum.
    let leCorpo = false;
    let validaComSchema = true;
    let evidencia = "";
    for (const arquivo of arquivosDaFuncao(dir)) {
      const fonte = readFileSync(arquivo, "utf8");
      if (!LE_CORPO.test(fonte)) continue;
      leCorpo = true;
      if (!VALIDA_COM_SCHEMA.test(fonte)) {
        validaComSchema = false;
        if (evidencia === "") {
          const linhas = fonte.split("\n");
          const indice = linhas.findIndex((l) => LE_CORPO.test(l));
          evidencia = `${arquivo}:${indice + 1}`;
        }
      }
    }
    medidas.push({
      nome: entrada,
      leCorpo,
      validaComSchema: leCorpo ? validaComSchema : false,
      evidencia,
    });
  }
  return medidas;
}

const medidas = medir();
const semValidacao = medidas
  .filter((m) => m.leCorpo && !m.validaComSchema)
  .map((m) => m.nome)
  .sort();

interface Baseline {
  medidoEm: string;
  comoRegerar: string;
  porQue: string;
  leCorpoSemSchema: string[];
}

function lerBaseline(): Baseline {
  if (!existsSync(ARQUIVO_BASELINE)) {
    return {
      medidoEm: "",
      comoRegerar: "",
      porQue: "",
      leCorpoSemSchema: [],
    };
  }
  return JSON.parse(readFileSync(ARQUIVO_BASELINE, "utf8")) as Baseline;
}

if (process.env.CONTRACT_BASELINE_UPDATE === "1") {
  const atual = lerBaseline();
  writeFileSync(
    ARQUIVO_BASELINE,
    `${JSON.stringify(
      {
        medidoEm: new Date().toISOString(),
        comoRegerar:
          "CONTRACT_BASELINE_UPDATE=1 npx vitest run tests/contract/edge-contract-coverage.test.ts",
        porQue:
          "Dívida de validação de entrada: função que lê o corpo da requisição sem schema. " +
          "A lista só pode encolher — tests/contract/edge-contract-coverage.test.ts reprova função nova aqui.",
        leCorpoSemSchema: semValidacao,
      } satisfies Baseline,
      null,
      2,
    )}\n`,
  );
  console.log(
    `[contract-baseline] regravado: ${atual.leCorpoSemSchema.length} -> ${semValidacao.length}`,
  );
}

const baseline = lerBaseline();

describe("catraca de validação de entrada das edge functions", () => {
  it("a linha de base existe e explica por que existe", () => {
    expect(existsSync(ARQUIVO_BASELINE)).toBe(true);
    expect(baseline.porQue).toMatch(/schema/i);
    expect(baseline.comoRegerar).toContain("CONTRACT_BASELINE_UPDATE=1");
  });

  it("nenhuma função nova lê o corpo sem validar por schema", () => {
    const novas = semValidacao.filter((n) => !baseline.leCorpoSemSchema.includes(n));
    expect(
      novas,
      `Estas funções leem o corpo da requisição sem schema e não estão na linha de base: ` +
        `${novas.join(", ")}. Valide a entrada (Zod + parseContractBody de ` +
        `_shared/contract-envelope.ts) em vez de aumentar a dívida.`,
    ).toEqual([]);
  });

  it("a dívida não cresce: a linha de base é exatamente o que ainda falta", () => {
    // Função que já foi corrigida tem de sair da lista, senão a catraca afrouxa
    // sozinha e deixa de reprovar uma regressão no mesmo arquivo.
    const jaCorrigidas = baseline.leCorpoSemSchema.filter((n) => !semValidacao.includes(n));
    expect(
      jaCorrigidas,
      `Já validam por schema e podem sair de ${ARQUIVO_BASELINE}: ${jaCorrigidas.join(", ")}`,
    ).toEqual([]);
  });

  it("todo endpoint com contrato declarado de fato valida por schema", () => {
    for (const endpoint of Object.keys(EDGE_CONTRACTS)) {
      const medida = medidas.find((m) => m.nome === endpoint);
      expect(medida, `${endpoint} não existe em ${RAIZ}/`).toBeDefined();
      if (!medida) continue;
      // Contrato declarado e endpoint sem schema = contrato de fachada.
      expect(
        medida.validaComSchema || !medida.leCorpo,
        `${endpoint} tem contrato em edge-contracts.ts mas lê o corpo sem validar (${medida.evidencia})`,
      ).toBe(true);
    }
  });

  it("endpoint isento existe e continua sem validar o corpo por schema", () => {
    for (const endpoint of Object.keys(EDGE_CONTRACT_EXEMPTIONS)) {
      const medida = medidas.find((m) => m.nome === endpoint);
      expect(medida, `${endpoint} está isento mas não existe em ${RAIZ}/`).toBeDefined();
      if (!medida) continue;
      // A isenção do webhook-inbound existe porque a assinatura HMAC é conferida
      // sobre os bytes originais: passar a desserializar e validar o corpo ali
      // quebra a verificação. Se isso acontecer, a isenção virou mentira.
      expect(
        medida.validaComSchema,
        `${endpoint} está isento mas passou a validar o corpo por schema — ` +
          `reveja a isenção em _shared/edge-contracts.ts`,
      ).toBe(false);
    }
  });

  it("contrato pendente está declarado como pendente, não como aplicado", () => {
    for (const endpoint of Object.keys(EDGE_CONTRACTS_PENDENTES)) {
      // Contrato pendente é o que já tem especificação e teste mas a função
      // ainda não aplica. Declarar como aplicado seria contrato de fachada.
      expect(EDGE_CONTRACTS[endpoint], `${endpoint} está em PENDENTES e em EDGE_CONTRACTS`)
        .toBeUndefined();
      expect(
        baseline.leCorpoSemSchema,
        `${endpoint} tem contrato pendente, então ainda é dívida medida`,
      ).toContain(endpoint);
    }
  });

  it("os webhooks do projeto têm contrato declarado ou isenção justificada", () => {
    const webhooks = medidas
      .map((m) => m.nome)
      .filter((nome) => /webhook|hook/.test(nome));
    const semCobertura = webhooks.filter(
      (nome) =>
        !(nome in EDGE_CONTRACTS) &&
        !(nome in EDGE_CONTRACTS_PENDENTES) &&
        !(nome in EDGE_CONTRACT_EXEMPTIONS),
    );
    expect(
      semCobertura,
      `Webhook sem contrato nem isenção em _shared/edge-contracts.ts: ${semCobertura.join(", ")}`,
    ).toEqual([]);
  });
  it("toda dívida restante tem motivo declarado: ou contrato pendente, ou isenção", () => {
    // Esta é a catraca que dá sentido a "nenhum endpoint fica sem validação".
    // Não basta a dívida não crescer: cada função que ainda lê o corpo sem
    // schema precisa estar nomeada em EDGE_CONTRACTS_PENDENTES (spec pronta,
    // função ainda não ligada — normalmente porque há PR de outro agente no
    // arquivo) ou em EDGE_CONTRACT_EXEMPTIONS (não dá para validar ali, com o
    // motivo e a evidência). Dívida sem motivo declarado é dívida esquecida.
    const semMotivo = baseline.leCorpoSemSchema.filter(
      (nome) =>
        !(nome in EDGE_CONTRACTS_PENDENTES) && !(nome in EDGE_CONTRACT_EXEMPTIONS),
    );
    expect(
      semMotivo,
      `Lê o corpo sem schema e não está declarado como pendente nem isento: ` +
        `${semMotivo.join(", ")}. Aplique o contrato ou declare o motivo em ` +
        `supabase/functions/_shared/edge-contracts.ts.`,
    ).toEqual([]);
  });
});
