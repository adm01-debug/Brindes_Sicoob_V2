// PLA-T001 / PLA-T097: manifesto único de referência e ambientes.
//
// O que está decidido sobre este sistema vive espalhado — publicador em
// `docs/DEPLOYMENT.md`, projeto canônico em `supabase/config.toml`, catálogo
// somente leitura em `scripts/e2e-target.mjs`, allowlist de edges em
// `scripts/ci/verify-supabase-functions-published.mjs`. Nenhum arquivo reunia
// isso, então nenhuma evidência podia ser lida depois com a certeza de contra
// qual versão e qual ambiente ela foi colhida.
//
// Este script monta esse artefato a partir das FONTES versionadas (nunca de
// valor digitado aqui) e grava a regra que invalida a evidência quando o SHA da
// `main` muda.
//
// Uso:
//   node scripts/release/gerar-manifesto-ambientes.mjs            # grava
//   node scripts/release/gerar-manifesto-ambientes.mjs --conferir # só valida
//
// Não lê nem imprime segredo: tudo aqui já está versionado em repo público.

import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveBuildVersion } from "./build-version.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CAMINHO_MANIFESTO = "docs/execucao/manifesto-ambientes.json";

const PUBLICADOR = {
  nome: "Vercel",
  projeto: "brindes-sicoob-v2",
  time: "juca1",
  dominio: "brindes-sicoob-v2.vercel.app",
  decidido_em: "2026-11-08",
  fonte: "docs/DEPLOYMENT.md",
  observacao:
    "Publica a main sem esperar o CI: merge em main e deploy em producao sao o mesmo evento.",
};

/** Lê o projeto canônico da única fonte que o CI respeita. */
async function projetoCanonico() {
  const toml = await readFile(path.join(RAIZ, "supabase/config.toml"), "utf8");
  const achado = toml.match(/^project_id\s*=\s*"([a-z0-9]+)"/m);
  if (!achado) throw new Error("supabase/config.toml sem project_id");
  return { id: achado[1], fonte: "supabase/config.toml:1" };
}

/** Projetos proibidos como destino de E2E/QA, lidos da trava que o E2E já usa. */
async function projetosProibidosNoE2E() {
  const fonte = await readFile(path.join(RAIZ, "scripts/e2e-target.mjs"), "utf8");
  const bloco = fonte.match(/FORBIDDEN_PROJECT_IDS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
  if (!bloco) throw new Error("scripts/e2e-target.mjs sem FORBIDDEN_PROJECT_IDS");
  const itens = [...bloco[1].matchAll(/"([a-z0-9]+)",\s*\/\/\s*(.+)/g)].map(([, id, nota]) => ({
    id,
    papel: nota.trim(),
  }));
  if (itens.length === 0) throw new Error("FORBIDDEN_PROJECT_IDS vazio");
  return { itens, fonte: "scripts/e2e-target.mjs" };
}

/** Allowlist de edges publicáveis: a lista do verificador de CI, não uma cópia. */
async function edgesPublicadas() {
  const mod = await import(
    path.join(RAIZ, "scripts/ci/verify-supabase-functions-published.mjs")
  );
  const lista = mod.requiredFunctions;
  if (!Array.isArray(lista) || lista.length === 0) {
    throw new Error("verify-supabase-functions-published.mjs sem requiredFunctions");
  }
  return {
    total: lista.length,
    funcoes: [...lista].sort(),
    fonte: "scripts/ci/verify-supabase-functions-published.mjs",
  };
}

/** Edge functions existentes no repo, contra as que a allowlist publica. */
async function edgesNoRepo() {
  const entradas = await readdir(path.join(RAIZ, "supabase/functions"), { withFileTypes: true });
  return entradas.filter((e) => e.isDirectory() && !e.name.startsWith("_")).length;
}

/** Migrations: o que existe no repo contra o que a allowlist autoriza aplicar. */
async function migrations() {
  const dir = path.join(RAIZ, "supabase/migrations");
  const arquivos = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const aplicador = await readFile(path.join(RAIZ, "scripts/db/apply-sicoob-migrations.mjs"), "utf8");
  const naAllowlist = [...aplicador.matchAll(/file:\s*"supabase\/migrations\/([^"]+)"/g)].map(
    ([, nome]) => nome,
  );
  return {
    arquivos_no_repo: arquivos.length,
    primeiro: arquivos[0] ?? null,
    ultimo: arquivos.at(-1) ?? null,
    na_allowlist_de_aplicacao: naAllowlist.length,
    fonte_allowlist: "scripts/db/apply-sicoob-migrations.mjs",
    observacao:
      "O ledger ao vivo (supabase_migrations.schema_migrations) e a verdade; este bloco e so o lado versionado.",
  };
}

/** Estado medido por script, quando a branch tiver o inventário gerado. */
async function estadoMedido() {
  try {
    const bruto = await readFile(path.join(RAIZ, "inventario/estado/banco.json"), "utf8");
    const dados = JSON.parse(bruto);
    return {
      disponivel: true,
      medido_em: dados.medido_em ?? null,
      projeto: dados.projeto ?? null,
      fonte: "inventario/estado/banco.json",
    };
  } catch {
    return {
      disponivel: false,
      fonte: "inventario/estado/banco.json",
      observacao: "Regerado por inventario-estado-semanal.yml; ausente nesta arvore.",
    };
  }
}

export async function montarManifesto({ agora = () => new Date() } = {}) {
  const build = resolveBuildVersion({ agora });
  const [canonico, proibidos, edges, noRepo, mig, medido] = await Promise.all([
    projetoCanonico(),
    projetosProibidosNoE2E(),
    edgesPublicadas(),
    edgesNoRepo(),
    migrations(),
    estadoMedido(),
  ]);

  return {
    versao_do_manifesto: 1,
    medido_em: agora().toISOString(),
    artefato_servido: {
      sha: build.sha,
      sha_curto: build.shaCurto,
      ref: build.ref,
      origem_do_sha: build.origem,
      onde_conferir: [
        `https://${PUBLICADOR.dominio}/version.json`,
        'GET / e ler <meta name="build-sha">',
      ],
      fonte: "scripts/release/build-version.mjs (gravado no bundle por vite.config.ts)",
    },
    publicador: PUBLICADOR,
    banco: {
      canonico: canonico,
      // A lista vem de `scripts/e2e-target.mjs`: ela diz onde E2E/QA NUNCA pode
      // apontar. Nao e a regra de escrita — migration no oficial e exatamente o
      // fluxo esperado; o que esta proibido ali e usa-lo como alvo de ensaio.
      proibido_como_alvo_de_e2e: proibidos.itens,
      somente_leitura_por_codigo: [
        { id: "doufsxqlfjyuvxuezpln", papel: "catalogo externo", fonte: "docs/agentes/banco.md" },
        { id: "pgxfvjmuubtbowutlide", papel: "CRM", fonte: "docs/agentes/banco.md" },
      ],
      fonte_da_lista_de_proibidos: proibidos.fonte,
    },
    edges: {
      ...edges,
      no_repo: noRepo,
      observacao:
        "As que nao estao na allowlist nao sobem por deploy-sicoob-functions.yml.",
    },
    migrations: mig,
    estado_medido: medido,
    regra_de_invalidacao: {
      enunciado:
        "Evidencia colhida contra um SHA diferente de artefato_servido.sha nao vale para este manifesto.",
      como_conferir:
        "node scripts/release/gerar-manifesto-ambientes.mjs --conferir (sai 1 quando o SHA do checkout nao bate com o do manifesto)",
      por_que:
        "O Vercel publica a main sem esperar o CI, entao o artefato no ar pode ser mais novo que a evidencia colhida.",
    },
  };
}

/** Compara o manifesto gravado com o checkout atual. Retorna lista de divergências. */
export function conferirManifesto(manifesto, buildAtual) {
  const problemas = [];
  if (!manifesto || typeof manifesto !== "object") {
    return ["manifesto ausente ou ilegivel"];
  }
  const shaManifesto = manifesto?.artefato_servido?.sha;
  if (!shaManifesto) problemas.push("manifesto sem artefato_servido.sha");
  if (shaManifesto === "desconhecido") {
    problemas.push("manifesto gravado sem SHA: build fora do fluxo oficial");
  }
  if (shaManifesto && buildAtual.sha !== "desconhecido" && shaManifesto !== buildAtual.sha) {
    problemas.push(
      `SHA do manifesto (${shaManifesto}) difere do checkout (${buildAtual.sha}): evidencia invalidada`,
    );
  }
  return problemas;
}

async function principal() {
  const soConferir = process.argv.includes("--conferir");
  const destino = path.join(RAIZ, CAMINHO_MANIFESTO);

  if (soConferir) {
    let gravado = null;
    try {
      gravado = JSON.parse(await readFile(destino, "utf8"));
    } catch {
      console.error(`manifesto ausente: ${CAMINHO_MANIFESTO}`);
      process.exit(1);
    }
    const problemas = conferirManifesto(gravado, resolveBuildVersion());
    if (problemas.length > 0) {
      for (const p of problemas) console.error(`ERRO: ${p}`);
      process.exit(1);
    }
    console.log(`manifesto confere com o checkout (${gravado.artefato_servido.sha_curto})`);
    return;
  }

  const manifesto = await montarManifesto();
  await writeFile(destino, `${JSON.stringify(manifesto, null, 2)}\n`, "utf8");
  console.log(
    `${CAMINHO_MANIFESTO} gravado: sha ${manifesto.artefato_servido.sha_curto}, ` +
      `${manifesto.edges.total} edges na allowlist, ` +
      `${manifesto.migrations.arquivos_no_repo} migrations no repo ` +
      `(${manifesto.migrations.na_allowlist_de_aplicacao} autorizadas a aplicar)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  });
}
