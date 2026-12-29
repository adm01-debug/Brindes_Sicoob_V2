#!/usr/bin/env node
/**
 * FE-191: snapshot de fatos reais de CI/testes para o painel
 * `/admin/saude-testes` (`src/pages/TestDashboard.tsx`).
 *
 * Antes, o painel mostrava n?meros fixos inventados (754 testes, 78% de
 * cobertura, "Pipeline: Sucesso"). Agora ele l? este arquivo, que ? gerado
 * a partir de fontes versionadas do reposit?rio ? nada de valor digitado ?
 * m?o. Se faltar execu??o recente, o campo fica `null` e a tela diz
 * "sem dados" em vez de exibir um n?mero que n?o existe.
 *
 * Uso:
 *   node scripts/ci-health-snapshot.mjs           # grava ci-health.json na raiz
 *   node scripts/ci-health-snapshot.mjs --check   # falha se desatualizado
 *
 * QA-33: o arquivo nasceu em `public/`, ou seja, era servido junto do site e
 * qualquer visitante lia cobertura, piso dos gates e estado do pipeline do
 * produto Sicoob. Passou para a raiz do repositorio, que nao entra no bundle:
 * a tela `/admin/saude-testes` carrega via `import ?url` (o Vite publica o
 * arquivo com hash e o painel, que ja e `AdminRoute` + MFA AAL2, busca por ele).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const SAIDA = "ci-health.json";
const BASELINE = "scripts/coverage-baseline.json";
const SMOKE_DOC = "docs/E2E_SMOKE_COVERAGE.md";
const COVERAGE_SUMMARY = "coverage/coverage-summary.json";

function lerJson(caminho) {
  return existsSync(caminho) ? JSON.parse(readFileSync(caminho, "utf8")) : null;
}

/** Extrai a tabela "Resumo" do documento gerado por e2e-smoke-coverage-doc.mjs. */
function lerResumoSmoke() {
  if (!existsSync(SMOKE_DOC)) return null;
  const texto = readFileSync(SMOKE_DOC, "utf8");
  const valor = (rotulo) => {
    const linha = texto
      .split("\n")
      .find((l) => l.startsWith("|") && l.includes(rotulo));
    const achado = linha?.match(/\*\*(\d+)\*\*/);
    return achado ? Number(achado[1]) : null;
  };
  const geradoEm = texto.match(/gerado automaticamente[^\n]*em (\d{4}-\d{2}-\d{2})/i);
  return {
    rotas_no_catalogo: valor("Rotas no catálogo"),
    rotas_com_smoke: valor("Rotas `smoke: true`"),
    features_autenticadas: valor("Features autenticadas cobertas"),
    smoke_publico: valor("Smoke público (sem auth)"),
    gerado_em: geradoEm ? geradoEm[1] : null,
  };
}

const baseline = lerJson(BASELINE);
const coberturaExecucao = lerJson(COVERAGE_SUMMARY);

const snapshot = {
  _comentario:
    "Gerado por scripts/ci-health-snapshot.mjs. Não edite à mão. null significa 'sem dado coletado'.",
  gerado_em: new Date().toISOString(),
  cobertura: baseline
    ? {
      fonte: "scripts/coverage-baseline.json",
      medido_em: baseline.medidoEm ?? null,
      medida_atual: baseline.medidaAtual ?? null,
      piso: baseline.piso ?? null,
    }
    : null,
  ultima_execucao_local: coberturaExecucao
    ? {
      fonte: COVERAGE_SUMMARY,
      medida_em: existsSync(COVERAGE_SUMMARY)
        ? new Date().toISOString()
        : null,
      total: coberturaExecucao.total ?? null,
    }
    : null,
  smoke: lerResumoSmoke(),
  gates: {
    cobertura_minima_global: baseline?.piso?.lines ?? null,
    cobertura_minima_criticos: 80,
    erros_de_tipagem: 0,
    falhas_e2e_permitidas: 0,
  },
};

const serializado = `${JSON.stringify(snapshot, null, 2)}\n`;
if (process.argv.includes("--check")) {
  const atual = existsSync(SAIDA) ? readFileSync(SAIDA, "utf8") : "";
  // S? compara o que n?o ? vol?til: `gerado_em` e `medida_em` mudam a cada run.
  const semVolateis = (txt) => txt.replace(/"(gerado_em|medida_em)": "[^"]*"/g, '"$1": ""');
  if (semVolateis(atual) !== semVolateis(serializado)) {
    console.error(`[ci-health] ${SAIDA} desatualizado. Rode: node ${process.argv[1]}`);
    process.exit(1);
  }
  console.log(`[ci-health] ${SAIDA} em dia.`);
  process.exit(0);
}

writeFileSync(SAIDA, serializado);
console.log(`[ci-health] ${SAIDA} gerado.`);
