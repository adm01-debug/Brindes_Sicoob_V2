import { describe, expect, it } from "vitest";
import {
  classificarDivergencia,
  ehModuloDoProjeto,
  ehSubconjuntoDeListaDoRepo,
  ehPseudoModulo,
  compararModulo,
  lerEszip,
  literaisEntreAspas,
  literaisNumericos,
  simbolosDeExecucao,
} from "../../scripts/check-edge-published-source.mjs";

/**
 * Monta um pacote ESZIP v2.3 igual ao que a Management API devolve, para que o
 * contrato binário fique travado por teste e não por memória de quem leu o dump.
 * Layout: magic(8) | u32 optsLen | opts | u32 headerLen | header | u32 npmLen |
 *         npm | u32 sourcesLen | sources
 */
function montarEszip(modulos: Array<{ spec: string; fonte: string }>, opcoes: { npm?: string[] } = {}) {
  const u32 = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  };

  const fontes: Buffer[] = [];
  const entradas: Buffer[] = [];
  let offset = 0;
  for (const m of modulos) {
    const fonte = Buffer.from(m.fonte, "utf8");
    fontes.push(fonte);
    const spec = Buffer.from(m.spec, "utf8");
    entradas.push(Buffer.concat([
      u32(spec.length), spec,
      Buffer.from([0]), // kind 0 = módulo
      u32(offset), u32(fonte.length),
      u32(0), u32(0), // sourcemap ausente
      Buffer.from([0]), // moduleKind
    ]));
    offset += fonte.length;
  }
  // Entrada npm (kind 2) exercita o salto de 4 bytes do parser.
  for (const nome of opcoes.npm ?? []) {
    const spec = Buffer.from(nome, "utf8");
    entradas.push(Buffer.concat([u32(spec.length), spec, Buffer.from([2]), u32(1)]));
  }

  const header = Buffer.concat(entradas);
  const sources = Buffer.concat(fontes);
  return Buffer.concat([
    Buffer.from("ESZIP2.3", "latin1"),
    u32(4), Buffer.from([0x00, 0x00, 0x01, 0x00]), // opções: sem checksum
    u32(header.length), header,
    u32(0), // sem npm snapshot
    u32(sources.length), sources,
  ]);
}

describe("leitura do pacote publicado", () => {
  it("extrai cada módulo com o fonte certo", () => {
    const pacote = montarEszip([
      { spec: "functions/exemplo/index.ts", fonte: "export const a = 1;" },
      { spec: "functions/_shared/cors.ts", fonte: "export function getCorsHeaders() {}" },
    ]);
    const mods = lerEszip(pacote);
    expect(mods.map((m) => m.spec)).toEqual([
      "functions/exemplo/index.ts",
      "functions/_shared/cors.ts",
    ]);
    expect(mods[0].fonte?.toString("utf8")).toBe("export const a = 1;");
    expect(mods[1].fonte?.toString("utf8")).toBe("export function getCorsHeaders() {}");
  });

  it("atravessa entrada npm sem desalinhar as seguintes", () => {
    const pacote = montarEszip(
      [{ spec: "functions/a/index.ts", fonte: "const x = 2;" }],
      { npm: ["@supabase/auth-js@2.69.1"] },
    );
    expect(lerEszip(pacote).map((m) => m.spec)).toEqual(["functions/a/index.ts"]);
  });

  it("recusa buffer que não é eszip em vez de devolver lixo", () => {
    expect(() => lerEszip(Buffer.from("não sou um pacote eszip de jeito nenhum")))
      .toThrow(/não é um pacote eszip/);
  });

  it("acusa seção de fontes truncada em vez de cortar o fonte em silêncio", () => {
    const pacote = montarEszip([{ spec: "functions/a/index.ts", fonte: "const x = 1;" }]);
    expect(() => lerEszip(pacote.subarray(0, pacote.length - 5))).toThrow(/truncada/);
  });
});

describe("quais entradas do pacote são módulo do projeto", () => {
  it("aceita os DOIS prefixos, porque dizem só como a função foi publicada", () => {
    // `functions/<slug>/...` vem do workflow do repo; `<slug>/...` vem de deploy
    // feito de outro lugar. Filtrar só o primeiro excluía em silêncio as três
    // `*-public-react`, que são exatamente as que não passaram pelo fluxo.
    expect(ehModuloDoProjeto("functions/expert-chat/index.ts")).toBe(true);
    expect(ehModuloDoProjeto("favorites-public-react/index.ts")).toBe(true);
  });

  it("descarta dependência remota", () => {
    expect(ehModuloDoProjeto("https://esm.sh/@supabase/supabase-js@2.45.0")).toBe(false);
    expect(ehModuloDoProjeto("npm:@supabase/supabase-js@2.49.4")).toBe(false);
  });

  it("descarta qualquer esquema, inclusive os que eu não previ", () => {
    // `vfs://N` e `static:` são do runtime da Supabase. A primeira versão do
    // filtro excluía só http/npm/jsr/node e deixou entrar 26.918 `vfs://`,
    // cada uma virando um falso "sem arquivo no repo".
    expect(ehModuloDoProjeto("vfs://0")).toBe(false);
    expect(ehModuloDoProjeto("static:qualquer-coisa")).toBe(false);
    expect(ehModuloDoProjeto("file:///tmp/x/index.ts")).toBe(false);
    expect(ehModuloDoProjeto("data:text/javascript,1")).toBe(false);
  });

  it("descarta nome solto de pedaço de empacotador", () => {
    // `i.ts`, `l.ts` e `e.ts` aparecem nos BYTES do pacote (dentro do payload das
    // dependências, de `.d.ts` e de sourcemap), mas nunca como entrada declarada
    // do header. Medido nos 98 pacotes: dos 169 especificadores aceitos, nenhum é
    // nome solto. Varredura textual os encontra; leitura estrutural, não.
    expect(ehModuloDoProjeto("i.ts")).toBe(false);
    expect(ehModuloDoProjeto("l.ts")).toBe(false);
    expect(ehModuloDoProjeto("lib.dom.d.ts")).toBe(false);
    expect(ehModuloDoProjeto("functions/a/index.ts")).toBe(true);
    expect(ehModuloDoProjeto("favorites-public-react/index.ts")).toBe(true);
  });

  it("exige extensão de fonte, para entrada sem esquema nem nome de arquivo não passar", () => {
    expect(ehModuloDoProjeto("functions/a/index")).toBe(false);
    expect(ehModuloDoProjeto("functions/a/index.ts")).toBe(true);
    expect(ehModuloDoProjeto("functions/a/util.mjs")).toBe(true);
  });

  it("descarta entrada de controle do eszip, que não é arquivo", () => {
    expect(ehPseudoModulo("---EDGE-RUNTIME-METADATA---")).toBe(true);
    expect(ehPseudoModulo("---SUPABASE-ESZIP-VERSION-ESZIP---")).toBe(true);
    expect(ehModuloDoProjeto("---EDGE-RUNTIME-METADATA---")).toBe(false);
    expect(ehPseudoModulo("functions/a/index.ts")).toBe(false);
  });
});

describe("símbolos de execução", () => {
  it("acha declaração colada no fim de comentário, que é como a transpilação entrega", () => {
    // Este é o caso que invalidou a primeira medição: ancorar em início de linha
    // perdia a declaração e fazia 95 de 95 funções parecerem divergentes.
    const transpilado = "/**\n * doc\n */ export function handleCorsPreflightIfNeeded(req) {\n  return null;\n}";
    expect(simbolosDeExecucao(transpilado)).toContain("fn:handleCorsPreflightIfNeeded");
  });

  it("ignora import de tipo, que não existe em runtime", () => {
    const s = simbolosDeExecucao('import type { SupabaseClient } from "./x.ts";\nimport { createClient } from "./y.ts";');
    expect(s.has("import:SupabaseClient")).toBe(false);
    expect(s.has("import:createClient")).toBe(true);
  });

  it("ignora membro marcado como tipo dentro de import misto", () => {
    const s = simbolosDeExecucao('import { type Opcoes, resolver } from "./z.ts";');
    expect(s.has("import:Opcoes")).toBe(false);
    expect(s.has("import:resolver")).toBe(true);
  });

  it("usa o nome do alias, que é o que o corpo chama", () => {
    expect(simbolosDeExecucao('import { json as responder } from "./r.ts";')).toContain("import:responder");
  });
});

describe("literais entre aspas", () => {
  it("não lê conteúdo de template literal, que a transpilação reflui", () => {
    const comCrase = "const p = `linha um\n    ${x}\n  : \"Nenhum pedido\"`;";
    expect([...literaisEntreAspas(comCrase)]).toEqual([]);
  });

  it("não confunde texto de comentário com valor", () => {
    expect([...literaisEntreAspas('// isto "parece valor" mas e comentario\nconst a = 1;')]).toEqual([]);
  });

  it("não transforma literal de regex com aspas em valor", () => {
    // `.replace(/'/g, "\\'")` desalinhava o pareamento de aspas e produzia um
    // "valor" que era pedaço de código — apareceu em send-transactional-email.
    const fonte = 'const t = texto.replace(/\'/g, "&apos;");\nconst msg = "assunto do e-mail";';
    const s = literaisEntreAspas(fonte);
    expect(s.has("assunto do e-mail")).toBe(true);
    expect([...s].some((v) => v.includes(".replace("))).toBe(false);
  });

  it("descarta caminho de dependência, porque esm.sh -> npm: é migração conhecida", () => {
    const s = literaisEntreAspas('import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";\nconst t = "mensagem de verdade";');
    expect(s.has("https://esm.sh/@supabase/supabase-js@2.49.4")).toBe(false);
    expect(s.has("mensagem de verdade")).toBe(true);
  });
});

describe("lista separada por vírgula é conjunto, não cadeia", () => {
  it("colunas de produção contidas nas do repo somem do relatório", () => {
    // `visual-search`: produção tem 11 colunas, o repo tem as mesmas 11 + `sale_price`.
    // Como cadeia, difere; como conjunto, publicar amplia e nada se perde.
    const repo = new Set([
      "id, name, sku, category_name, subcategory, description, price, sale_price, colors, materials, tags, images",
    ]);
    expect(ehSubconjuntoDeListaDoRepo(
      "id, name, sku, category_name, subcategory, description, price, colors, materials, tags, images",
      repo,
    )).toBe(true);
  });

  it("cabeçalhos de CORS de produção contidos nos do repo somem do relatório", () => {
    const repo = new Set(["authorization, x-client-info, apikey, content-type, x-request-id, traceparent, tracestate, baggage"]);
    expect(ehSubconjuntoDeListaDoRepo("authorization, x-client-info, apikey, content-type, traceparent", repo)).toBe(true);
  });

  it("item que o repo não tem continua sendo achado", () => {
    const repo = new Set(["id, name, sku"]);
    expect(ehSubconjuntoDeListaDoRepo("id, coluna_que_o_repo_nao_tem", repo)).toBe(false);
  });

  it("superconjunto em OUTRO arquivo também derruba o achado", () => {
    // `admin-audit-hook` declara os cabeçalhos no próprio index; o repo declara a
    // lista maior em `_shared/cors.ts`. Comparar só dentro do módulo não resolve.
    const d = compararModulo({
      spec: "functions/admin-audit-hook/index.ts",
      publicado: 'const h = "authorization, apikey, content-type, traceparent";',
      repo: 'import { getCorsHeaders } from "../_shared/cors.ts";',
      fonteInteiro: "",
      literaisGlobais: new Set(["authorization, apikey, content-type, x-request-id, traceparent, tracestate"]),
    });
    expect(d.valoresOrfaos).toEqual([]);
  });

  it("valor sem vírgula não entra nessa regra", () => {
    expect(ehSubconjuntoDeListaDoRepo("mensagem simples", new Set(["a, b, c"]))).toBe(false);
  });
});

describe("literais numéricos", () => {
  it("pega limite trocado, que não cria símbolo nem cadeia nova", () => {
    expect([...literaisNumericos("const limite = 500;")]).toEqual(["500"]);
  });

  it("ignora número de 1 ou 2 dígitos, que aparece em toda parte", () => {
    expect([...literaisNumericos("const a = 5, b = 42, c = -1;")]).toEqual([]);
  });

  it("ignora número dentro de texto e de comentário", () => {
    expect([...literaisNumericos('const s = "versao 999";')]).toEqual([]);
    expect([...literaisNumericos("// limite antigo era 999\nconst a = 1;")]).toEqual([]);
  });

  it("normaliza separador e aceita decimal", () => {
    const s = literaisNumericos("const x = 1_000; const y = 12.5;");
    expect(s.has("1000")).toBe(true);
    expect(s.has("12.5")).toBe(true);
  });

  it("número é comparado só no mesmo módulo, de propósito", () => {
    // Número se repete por coincidência: `503` existe em 4 funções sem relação
    // entre si. Se a busca fosse no repo inteiro, o `503` do `health-check` -
    // que ninguém devolve naquela função - desapareceria, e com ele a única
    // pergunta do lote que o código não responde. O preço aceito é o falso
    // positivo do valor que virou constante nomeada em outro módulo.
    const d = compararModulo({
      spec: "functions/health-check/index.ts",
      publicado: "const r = new Response(null, { status: 503 });",
      repo: "const r = new Response(null, { status: 204 });",
      fonteInteiro: "return jsonResponse({ erro: 1 }, 503);", // 503 existe em OUTRA funcao
    });
    expect(d.numerosOrfaos).toEqual(["503"]);
    expect(classificarDivergencia(d)).toBe("a-classificar");
  });

  it("número vivo em produção e ausente do repo entra como caso a classificar", () => {
    const d = compararModulo({
      spec: "functions/a/index.ts",
      publicado: "const limite = 500;",
      repo: "const limite = 5;",
      fonteInteiro: "const limite = 5;",
    });
    expect(d.numerosOrfaos).toEqual(["500"]);
    expect(classificarDivergencia(d)).toBe("a-classificar");
  });
});

describe("comparação de módulo", () => {
  const base = { spec: "functions/a/index.ts" };

  it("literal que mudou de arquivo no refactor não é órfão", () => {
    const d = compararModulo({
      ...base,
      publicado: 'const titulo = "Relatório de Pedidos";',
      repo: 'import { titulo } from "../_shared/relatorio.ts";',
      fonteInteiro: 'export const titulo = "Relatório de Pedidos";',
    });
    expect(d.valoresOrfaos).toEqual([]);
  });

  it("literal que não existe em nenhum arquivo do repo é órfão", () => {
    const d = compararModulo({
      ...base,
      publicado: 'const t = "comportamento que ninguem versionou";',
      repo: "const t = 1;",
      fonteInteiro: "nada aqui",
    });
    expect(d.valoresOrfaos).toEqual(["comportamento que ninguem versionou"]);
    expect(classificarDivergencia(d)).toBe("a-classificar");
  });

  it("repo à frente é o estado normal de quem está fora da allowlist", () => {
    const d = compararModulo({
      ...base,
      publicado: "export function json() {}",
      repo: "export function json() {}\nexport function criarJsonRes() {}",
      fonteInteiro: "",
    });
    expect(d.simbolosSoNoRepo).toContain("fn:criarJsonRes");
    expect(d.valoresOrfaos).toEqual([]);
    expect(classificarDivergencia(d)).toBe("repo-a-frente");
  });

  it("fonte equivalente não gera achado", () => {
    const igual = 'export const limite = 50;\nconst msg = "tudo certo aqui";';
    expect(classificarDivergencia(compararModulo({ ...base, publicado: igual, repo: igual })))
      .toBe("equivalente");
  });

  it("renomeação deliberada aparece como símbolo só em produção, não como caso a classificar", () => {
    // `jsonRes` -> `criarJsonRes` foi mudança do repo: publicar aplica a intenção.
    const d = compararModulo({
      ...base,
      publicado: "function jsonRes() {}",
      repo: "function criarJsonRes() {}\nconst jsonRes = criarJsonRes;",
      fonteInteiro: "",
    });
    expect(d.valoresOrfaos).toEqual([]);
    expect(classificarDivergencia(d)).toBe("simbolo-so-em-producao");
  });
});
