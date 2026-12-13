#!/usr/bin/env node
// Inventario gerado do lado do repositorio (sem acesso ao banco):
//  - edge functions: linhas, segredos lidos (Deno.env.get) e quem as invoca (src, migrations, outras edges, e2e, CI)
//  - tabelas: para cada nome recebido em stdin (uma por linha), quantos .from('tabela') ha em src/ e supabase/functions/
// Uso: node scripts/inventario/gerar-repo.mjs            -> escreve inventario/estado/edges.json
//      node scripts/inventario/gerar-repo.mjs < tabelas.txt -> tambem escreve inventario/estado/tabelas-uso.json
import { readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath: `new URL(...).pathname` deixa espaço como %20 e o script quebrava (ENOENT) em checkout com espaço no caminho.
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const FDIR = join(RAIZ, 'supabase/functions');
const OUT = join(RAIZ, 'inventario/estado');
mkdirSync(OUT, { recursive: true });

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function executarRg(args) {
  try {
    return execFileSync('rg', args, { encoding: 'utf8' });
  } catch (erro) {
    // O ripgrep usa exit 1 para "nenhum resultado"; isso não é falha da busca.
    if (erro?.status === 1) return '';
    if (erro?.code === 'ENOENT') {
      throw new Error('ripgrep (rg) não encontrado; o inventário não pode ser gerado com segurança.', { cause: erro });
    }
    const status = Number.isInteger(erro?.status) ? erro.status : 'desconhecido';
    throw new Error(`ripgrep (rg) falhou com exit ${status}; o inventário não foi gerado.`, { cause: erro });
  }
}
function rgCount(pattern, paths) {
  const out = executarRg(['-c', '--no-messages', pattern, ...paths.map((p) => join(RAIZ, p))]);
  return out.split('\n').filter(Boolean).reduce((n, l) => n + Number(l.slice(l.lastIndexOf(':') + 1)), 0);
}
function rgFiles(pattern, paths) {
  return executarRg(['-l', '--no-messages', pattern, ...paths.map((p) => join(RAIZ, p))])
    .split('\n').filter(Boolean).map((f) => f.slice(RAIZ.length));
}
// VAR-096: o nome da edge pode ser passado por constante (`const FN = 'edge'; functions.invoke(FN)`), e o padrão
// literal acima não enxerga isso — `step-up-verify` aparecia como órfão com 4 chamadas reais em `useStepUpAuth.ts`.
// Citação solta do nome (log, mapa, teste) não é chamada: só conta quando a constante vai para `functions.invoke(`.
function chamadoresPorConstante(nome) {
  const q = esc(nome);
  const achados = [];
  for (const arquivo of rgFiles(`['"\`]${q}['"\`]`, ['src'])) {
    const conteudo = readFileSync(join(RAIZ, arquivo), 'utf8');
    const ids = [...conteudo.matchAll(
      new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*['"\`]${q}['"\`]`, 'g'),
    )].map((m) => m[1]);
    if (ids.some((id) => new RegExp(`functions\\.invoke\\(\\s*${esc(id)}\\b`).test(conteudo))) achados.push(arquivo);
  }
  return achados;
}

const edges = readdirSync(FDIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && existsSync(join(FDIR, d.name, 'index.ts')))
  .map((d) => d.name).sort();

const inventario = {};
for (const f of edges) {
  const q = esc(f);
  const code = readFileSync(join(FDIR, f, 'index.ts'), 'utf8');
  const envs = [...new Set([...code.matchAll(/Deno\.env\.get\(\s*['"]([A-Z0-9_]+)['"]/g)].map((m) => m[1]))].sort();
  const src = rgFiles(`(functions\\.invoke\\(\\s*['"\`]${q}['"\`]|functions/v1/${q}\\b|['"\`]${q}['"\`]\\s*[,)])`, ['src']);
  for (const arquivo of chamadoresPorConstante(f)) {
    if (!src.includes(arquivo)) src.push(arquivo);
  }
  const migrations = rgFiles(`functions/v1/${q}\\b`, ['supabase/migrations']);
  // O manifesto de autorização (`_shared/edge-authz-manifest.ts`) cita TODAS as edges pelo nome e os testes de
  // `supabase/functions/tests` também: contá-los como "chamador" fazia `sem_chamador` nunca disparar (30 edges sem uso real).
  const NAO_E_CHAMADOR = /^supabase\/functions\/(?:_shared\/edge-authz-manifest\.ts|tests\/)/;
  const outrasEdges = rgFiles(`functions/v1/${q}\\b|['"\`]${q}['"\`]`, ['supabase/functions'])
    .filter((p) => !p.startsWith(`supabase/functions/${f}/`) && !NAO_E_CHAMADOR.test(p));
  const e2e = rgFiles(q, ['e2e']);
  const ci = rgFiles(q, ['.github/workflows', 'supabase/config.toml']);
  inventario[f] = {
    linhas: code.split('\n').length,
    segredos_lidos: envs,
    chamada_em: { src: src.length, migrations: migrations.length, outras_edges: outrasEdges.length, e2e: e2e.length, ci_config: ci.length },
    sem_chamador: src.length + migrations.length + outrasEdges.length === 0,
  };
}
const semChamador = Object.entries(inventario).filter(([, v]) => v.sem_chamador).map(([k]) => k);
writeFileSync(join(OUT, 'edges.json'), JSON.stringify({ gerado_em: new Date().toISOString(), total: edges.length, sem_chamador_no_repo: semChamador, edge_functions: inventario }) + '\n');
console.log(`edges: ${edges.length} | sem chamador no repo (src/migrations/edges): ${semChamador.length}`);

if (!process.stdin.isTTY) {
  // Em shell sem TTY e sem stdin redirecionado (ex.: `npm run inventario:repo`), a leitura do fd 0 não bloqueia e
  // levanta EAGAIN depois de gravar edges.json, devolvendo exit 1; sem entrada = sem lista de tabelas.
  let entrada = '';
  try {
    entrada = readFileSync(0, 'utf8');
  } catch (erro) {
    if (erro.code !== 'EAGAIN' && erro.code !== 'EOF') throw erro;
  }
  const nomes = entrada.split(/\s+/).filter(Boolean);
  if (nomes.length > 0) {
    const uso = {};
    for (const t of nomes) {
      const q = esc(t);
      uso[t] = {
        from_src: rgCount(`\\.from\\(\\s*['"\`]${q}['"\`]`, ['src']),
        from_edges: rgCount(`\\.from\\(\\s*['"\`]${q}['"\`]`, ['supabase/functions']),
        em_types_ts: rgCount(`^\\s+${q}: \\{`, ['src/integrations/supabase/types.ts']) > 0,
      };
    }
    const semFrom = Object.entries(uso).filter(([, v]) => v.from_src + v.from_edges === 0).map(([k]) => k);
    writeFileSync(join(OUT, 'tabelas-uso.json'), JSON.stringify({ gerado_em: new Date().toISOString(), total: nomes.length, sem_from_em_src_nem_edges: semFrom, tabelas: uso }) + '\n');
    console.log(`tabelas: ${nomes.length} | sem .from() em src nem edges: ${semFrom.length}`);
  }
}
