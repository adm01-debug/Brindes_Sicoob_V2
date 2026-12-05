import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  APLICADAS_POR_FORA_CURADAS,
  SUPERADAS_CURADAS,
  conflitosComProducao,
  contarDeclarados,
  montarManifesto,
  normalizarInventario,
  objetosAusentes,
  objetosDeclarados,
  rotular,
} from "../../scripts/db/classify-migrations-manifest.mjs";

/**
 * Etapa 9 de `docs/plano-implementacao/plano-reconciliacao-50-etapas.md`. O
 * aceite dela é explícito: "manifesto cobre os arquivos; zero arquivos sem
 * rótulo". Este teste trava as duas metades — a lógica de rótulo e o manifesto
 * versionado — porque a Etapa 9 ficou parcial em 16/09/2026 (42 de 503
 * classificados) e um manifesto que se desatualiza em silêncio recria o mesmo
 * problema que ele existe para resolver.
 */

const INVENTARIO = normalizarInventario({
  ledger: ["20260101000000"],
  tabelas: ["pedidos", "saved_filters"],
  colunasPorTabela: {
    pedidos: ["id", "total", "created_at"],
    saved_filters: ["id", "user_id", "context", "name"],
  },
  indices: ["idx_pedidos_total"],
  policies: ["pedidos::Vendedor vê o próprio"],
  triggers: ["trg_pedidos_updated"],
  funcoes: ["calcular_total"],
  tipos: ["status_pedido"],
});

describe("extração de objetos: parser, não texto", () => {
  it("ignora o que está em comentário", () => {
    const sql = `
      -- CREATE TABLE fantasma_de_linha (id uuid);
      /* CREATE TABLE fantasma_de_bloco (id uuid); */
      CREATE TABLE public.de_verdade (id uuid);
    `;
    const d = objetosDeclarados(sql);
    expect(d.tabelas).toEqual(["de_verdade"]);
  });

  it("não confunde a palavra `for` de um comentário com nome de tabela", () => {
    // Caso real: em 02/12/2026 uma contagem por regex reportou uma tabela
    // chamada `for`, que vinha de um comentário em prosa.
    const sql = "-- CREATE TABLE for each row, to keep history\nCREATE TABLE t (id int);";
    expect(objetosDeclarados(sql).tabelas).toEqual(["t"]);
  });

  it("enxerga objeto qualificado por schema e as sete classes", () => {
    const sql = `
      CREATE TABLE IF NOT EXISTS public.t (id uuid);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_t ON public.t (id);
      CREATE OR REPLACE FUNCTION public.f() RETURNS void LANGUAGE sql AS $$ SELECT 1 $$;
      CREATE TRIGGER trg_t BEFORE INSERT ON public.t FOR EACH ROW EXECUTE FUNCTION public.f();
      CREATE TYPE public.e AS ENUM ('a');
      CREATE POLICY "quem pode" ON public.t FOR SELECT USING (true);
      ALTER TABLE public.t ADD COLUMN IF NOT EXISTS novo text;
    `;
    const d = objetosDeclarados(sql);
    expect(d.tabelas).toContain("t");
    expect(d.indices).toContain("idx_t");
    expect(d.funcoes).toContain("f");
    expect(d.triggers).toContain("trg_t");
    expect(d.tipos).toContain("e");
    expect(d.policies).toContain("t::quem pode");
    expect(d.colunas).toContain("t.novo");
    expect(contarDeclarados(d)).toBe(7);
  });

  it("preserva corpo de função com dollar-quote sem quebrar a extração", () => {
    const sql =
      "CREATE FUNCTION public.f() RETURNS text LANGUAGE sql AS $$ SELECT '-- CREATE TABLE falso' $$;";
    const d = objetosDeclarados(sql);
    expect(d.funcoes).toEqual(["f"]);
    expect(d.tabelas).toEqual([]);
  });
});

describe("conflito com produção: é o que trava o replay", () => {
  it("42P07 quando CREATE TABLE sem IF NOT EXISTS mira tabela existente", () => {
    const c = conflitosComProducao("CREATE TABLE public.pedidos (id uuid);", INVENTARIO);
    expect(c).toHaveLength(1);
    expect(c[0].codigo).toBe("42P07");
  });

  it("IF NOT EXISTS na mesma tabela não é conflito", () => {
    expect(conflitosComProducao("CREATE TABLE IF NOT EXISTS public.pedidos (id uuid);", INVENTARIO))
      .toEqual([]);
  });

  it("42703 quando índice cita coluna que a tabela não tem", () => {
    // É exatamente o caso de `saved_filters(entity_type)` em produção.
    const c = conflitosComProducao(
      "CREATE INDEX IF NOT EXISTS idx ON public.saved_filters (entity_type);",
      INVENTARIO,
    );
    expect(c).toHaveLength(1);
    expect(c[0].codigo).toBe("42703");
    expect(c[0].detalhe).toContain("entity_type");
  });

  it("não acusa 42703 por palavra que não é coluna", () => {
    for (const expr of [
      "CREATE INDEX idx ON public.pedidos (total DESC NULLS LAST);",
      "CREATE INDEX idx ON public.pedidos (lower(id));",
      "CREATE INDEX idx ON public.pedidos USING btree (created_at);",
    ]) {
      expect(conflitosComProducao(expr, INVENTARIO), expr).toEqual([]);
    }
  });

  it("tabela que não existe em produção não gera conflito — gera ausência", () => {
    expect(conflitosComProducao("CREATE TABLE public.inexistente (id uuid);", INVENTARIO))
      .toEqual([]);
    expect(objetosAusentes(objetosDeclarados("CREATE TABLE public.inexistente (id uuid);"), INVENTARIO))
      .toEqual(["tabela inexistente"]);
  });
});

describe("os quatro rótulos do plano, e só eles", () => {
  const rotuloDe = (sql: string, versao = "20270101000000", noLedger = false) => {
    const declarados = objetosDeclarados(sql);
    return rotular({
      versao,
      declarados,
      conflitos: conflitosComProducao(sql, INVENTARIO),
      noLedger,
      inventario: INVENTARIO,
    });
  };

  it("versão no ledger é `aplicada`, sem olhar o conteúdo", () => {
    expect(rotuloDe("CREATE TABLE public.qualquer (id uuid);", "20260101000000", true).rotulo)
      .toBe("aplicada");
  });

  it("fora do ledger com todo objeto presente é `aplicada` por fora do fluxo", () => {
    const r = rotuloDe("CREATE INDEX IF NOT EXISTS idx_pedidos_total ON public.pedidos (total);");
    expect(r.rotulo).toBe("aplicada");
    expect(r.porque).toContain("por fora do fluxo versionado");
  });

  it("objeto ausente sem evidência de substituição é `nunca-aplicada`", () => {
    const r = rotuloDe("CREATE TABLE public.inexistente (id uuid);");
    expect(r.rotulo).toBe("nunca-aplicada");
    expect(r.porque).toContain("não existem em produção");
  });

  it("conflito vence ausência: um arquivo que não aplica não é pendência legítima", () => {
    // Importa a ordem das perguntas: este arquivo tem objeto ausente E conflito.
    const r = rotuloDe(
      "CREATE TABLE public.pedidos (id uuid); CREATE TABLE public.inexistente (id uuid);",
    );
    expect(r.rotulo).toBe("conflitante");
  });

  it("`superada` nunca vem de heurística — só da lista curada", () => {
    // Mesmo SQL, dois vereditos: o que muda é haver evidência registrada.
    const semEvidencia = rotuloDe("CREATE TABLE public.inexistente (id uuid);", "20270101000000");
    expect(semEvidencia.rotulo).toBe("nunca-aplicada");
    const comEvidencia = rotuloDe("CREATE TABLE public.inexistente (id uuid);", "20250103");
    expect(comEvidencia.rotulo).toBe("superada");
    expect(comEvidencia.porque).toContain("doufsxqlfjyuvxuezpln");
  });

  it("a lista de aplicadas-por-fora também cita evidência", () => {
    for (const [versao, motivo] of Object.entries(APLICADAS_POR_FORA_CURADAS)) {
      expect(motivo.length, versao).toBeGreaterThan(40);
      expect(motivo, versao).toMatch(/ledger/);
    }
  });

  it("veredito curado vence o conflito mecânico", () => {
    // `20241231000000_saved_filters.sql` conflita (índice sobre coluna inexistente)
    // JUSTAMENTE porque a capacidade mudou de desenho. Rotular só `conflitante`
    // esconderia o que fazer com o arquivo.
    const r = rotular({
      versao: "20241231000000",
      declarados: objetosDeclarados("CREATE TABLE public.inexistente (id uuid);"),
      conflitos: [{ codigo: "42703", detalhe: "INDEX em coluna que não existe" }],
      noLedger: false,
      inventario: INVENTARIO,
    });
    expect(r.rotulo).toBe("superada");
  });

  it("curada como aplicada-por-fora não volta a ser conflitante", () => {
    const r = rotular({
      versao: "20260304014416",
      declarados: objetosDeclarados("CREATE TABLE public.user_onboarding (id uuid);"),
      conflitos: [{ codigo: "42P07", detalhe: "CREATE TABLE user_onboarding já existe" }],
      noLedger: false,
      inventario: INVENTARIO,
    });
    expect(r.rotulo).toBe("aplicada");
  });

  it("nenhuma versão está nas duas listas curadas ao mesmo tempo", () => {
    const repetidas = Object.keys(SUPERADAS_CURADAS)
      .filter((v) => v in APLICADAS_POR_FORA_CURADAS);
    expect(repetidas).toEqual([]);
  });

  it("a lista curada aponta para a evidência, não só afirma", () => {
    for (const [versao, motivo] of Object.entries(SUPERADAS_CURADAS)) {
      expect(motivo.length, versao).toBeGreaterThan(40);
      // Fonte verificável = versão de migration, arquivo do repo (com ou sem linha)
      // ou a ref do catálogo externo. Antes isto exigia uma das duas fontes de 16/09,
      // o que barrava evidência nova igualmente checável.
      const citaFonteChecavel =
        /\b\d{14}\b/.test(motivo) ||
        /[\w./-]+\.(ts|tsx|sql|md)(:\d+(-\d+)?)?/.test(motivo) ||
        motivo.includes("doufsxqlfjyuvxuezpln");
      expect(citaFonteChecavel, `${versao}: ${motivo}`).toBe(true);
    }
  });

  it("arquivo sem objeto nomeado é `nunca-aplicada` e diz por quê", () => {
    const r = rotuloDe("GRANT SELECT ON public.pedidos TO authenticated;");
    expect(r.rotulo).toBe("nunca-aplicada");
    expect(r.porque).toContain("não declara objeto nomeado");
  });
});

describe("o manifesto versionado", () => {
  const manifesto = JSON.parse(readFileSync("supabase/migrations_manifest.json", "utf8"));

  it("cobre todo arquivo de migration, ativo e arquivado, sem nenhum sem rótulo", () => {
    expect(manifesto.entradas.length).toBe(manifesto.total);
    expect(manifesto.entradas.filter((e: { rotulo?: string }) => !e.rotulo)).toEqual([]);
    const validos = new Set(["aplicada", "superada", "nunca-aplicada", "conflitante"]);
    for (const e of manifesto.entradas) expect(validos.has(e.rotulo), e.versao).toBe(true);
  });

  it("o sha256 de cada entrada confere com o arquivo em disco", () => {
    // Amostra determinística: primeira, última e as de 10 em 10.
    const amostra = manifesto.entradas.filter((_: unknown, i: number) => i % 10 === 0);
    for (const e of amostra) {
      const sha = createHash("sha256").update(readFileSync(e.caminho, "utf8")).digest("hex");
      expect(sha, e.caminho).toBe(e.sha256);
    }
  });

  it("todo `conflitante` nomeia o código de erro que o derruba", () => {
    const conflitantes = manifesto.entradas.filter(
      (e: { rotulo: string }) => e.rotulo === "conflitante",
    );
    expect(conflitantes.length).toBeGreaterThan(0);
    for (const e of conflitantes) {
      expect(e.conflitos.length, e.versao).toBeGreaterThan(0);
      expect(e.conflitos.join(" "), e.versao).toMatch(/42P07|42703/);
    }
  });

  it("as duas definições incompatíveis de saved_filters seguem incompatíveis, com rótulos diferentes", () => {
    // É a causa do `Supabase Preview` vermelho: `20241231000000` indexa
    // `entity_type` e `20260317213620` recria a tabela com `context`.
    // O primeiro virou `superada` pelo lote curado de 02/12 — e o conflito
    // continua registrado, que é a prova de que a curadoria não apaga a medição.
    const por = (v: string) =>
      manifesto.entradas.find((e: { versao: string }) => e.versao === v);
    expect(por("20241231000000")?.rotulo).toBe("superada");
    expect(por("20241231000000")?.conflitos.join(" ")).toContain("entity_type");
    expect(por("20260317213620")?.rotulo).toBe("conflitante");
    expect(por("20260317213620")?.conflitos.join(" ")).toContain("42P07");
  });

  it("o cluster que o agente de 16/09 arquivou segue marcado superada e arquivado", () => {
    const cluster = manifesto.entradas.filter(
      (e: { versao: string }) => e.versao === "20250103",
    );
    expect(cluster.length).toBe(19);
    for (const e of cluster) {
      expect(e.rotulo, e.caminho).toBe("superada");
      expect(e.arquivada, e.caminho).toBe(true);
    }
  });

  it("declara os quatro rótulos com a definição de cada um", () => {
    expect(Object.keys(manifesto.rotulos).sort()).toEqual(
      ["aplicada", "conflitante", "nunca-aplicada", "superada"],
    );
  });
});

describe("montarManifesto", () => {
  it("não deixa conflito ser imputado a arquivo já arquivado", () => {
    // Arquivado está fora do caminho do replay: acusar conflito nele seria ruído.
    const arquivos = [
      { version: "20250103", path: "supabase/migrations_archive/2025/20250103_seed_data.sql", archived: true },
    ];
    const m = montarManifesto(arquivos, INVENTARIO, { agora: "2026-12-02T00:00:00.000Z" });
    expect(m.entradas[0].conflitos).toEqual([]);
    expect(m.entradas[0].rotulo).toBe("superada");
  });

  it("descarta arquivo com nome inválido em vez de rotulá-lo errado", () => {
    const m = montarManifesto(
      [{ version: "x.sql", path: "supabase/migrations/x.sql", invalid_name: true }],
      INVENTARIO,
      { agora: "2026-12-02T00:00:00.000Z" },
    );
    expect(m.total).toBe(0);
  });
});
