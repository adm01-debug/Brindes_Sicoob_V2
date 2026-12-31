#!/usr/bin/env node
/**
 * PLC-17: policia da quarentena de testes instaveis.
 *
 * Teste que falha de forma intermitente vira `it.skip` e fica desligado para sempre.
 * O contrato aqui e: todo skip de quarentena precisa de DONO e PRAZO, registrado em
 * `tests/QUARANTENA.md`, e o prazo e vigiado. Vencido, o build quebra - o teste volta
 * ao ar ou a quarentena e renovada com justificativa.
 *
 * Dois lados, os dois conferidos:
 *   1. marcador no codigo  -> `// quarantena: <motivo> | dono: <quem> | prazo: AAAA-MM-DD`
 *      logo acima de um `it.skip`/`describe.skip`/`test.skip`
 *   2. linha no registro   -> tabela de `tests/QUARANTENA.md` com o mesmo arquivo, dono e prazo
 *
 * Sai com 1 quando acha skip de quarentena sem marcador, marcador sem linha no registro,
 * registro sem o skip no codigo, ou prazo vencido.
 *
 * Uso: node scripts/check-test-quarantine.mjs [--json] [--hoje=AAAA-MM-DD]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const RAIZ = process.cwd();
const RAIZ_TESTES = join(RAIZ, 'tests');
const REGISTRO = join(RAIZ_TESTES, 'QUARANTENA.md');
const SAIDA_JSON = process.argv.includes('--json');
const HOJE = (process.argv.find((a) => a.startsWith('--hoje='))?.split('=')[1]) ?? new Date().toISOString().slice(0, 10);

const RE_MARCADOR = /\/\/\s*quarentena:\s*(?<motivo>.+?)\s*\|\s*dono:\s*(?<dono>[^|]+?)\s*\|\s*prazo:\s*(?<prazo>\d{4}-\d{2}-\d{2})/i;
const RE_SKIP = /\b(it|test|describe)(\.each\([^)]*\))?\.(skip|todo)\s*\(/;

function arquivosTeste(dir) {
  const saida = [];
  if (!existsSync(dir)) return saida;
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    const st = statSync(caminho);
    if (st.isDirectory()) saida.push(...arquivosTeste(caminho));
    else if (/\.(test|spec)\.(ts|tsx|js|jsx|mjs)$/.test(nome)) saida.push(caminho);
  }
  return saida;
}

/** Apaga o conteudo de strings/templates (preservando comprimento e quebras de linha) para nao
 *  confundir `"it.skip('x')"` escrito como DADO de teste com um skip de verdade.
 *  Roda no arquivo inteiro: template literal de varias linhas so fecha em outra linha. */
function semStrings(sql) {
  let out = '';
  let i = 0;
  let aspa = null;
  while (i < sql.length) {
    const c = sql[i];
    const nl = c === '\n';
    if (aspa) {
      if (c === '\\' && i + 1 < sql.length) { out += (nl ? '\n' : ' ') + (sql[i + 1] === '\n' ? '\n' : ' '); i += 2; continue; }
      if (c === aspa) { out += c; i++; aspa = null; continue; }
      out += nl ? '\n' : ' ';
      i++;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { aspa = c; out += c; i++; continue; }
    out += c;
    i++;
  }
  return out;
}

/** Skips de quarentena achados no codigo: `{arquivo, linha, motivo, dono, prazo}`. */
function skipsNoCodigo() {
  const achados = [];
  for (const caminho of arquivosTeste(RAIZ_TESTES)) {
    const bruto = readFileSync(caminho, 'utf8');
    // So conta skip que aparece em CODIGO. Um `it.skip` dentro de string ou template
    // literal e DADO de teste (varios gates deste repo testam o proprio padrao de skip),
    // nao um desligamento. Mascarar o arquivo inteiro e o que cobre template multi-linha.
    const linhas = bruto.split('\n');
    const codigo = semStrings(bruto).split('\n');
    const rel = relative(RAIZ, caminho).split(sep).join('/');
    for (let i = 0; i < linhas.length; i++) {
      if (!RE_SKIP.test(codigo[i] ?? '')) continue;
      // o marcador vale nas 3 linhas acima (comentario imediatamente antes do skip)
      let marcador = null;
      for (let k = Math.max(0, i - 3); k < i; k++) {
        const m = RE_MARCADOR.exec(linhas[k]);
        if (m?.groups) { marcador = m.groups; break; }
      }
      achados.push({ arquivo: rel, linha: i + 1, ...(marcador ?? {}) });
    }
  }
  return achados;
}

/** Linhas da tabela de `tests/QUARANTENA.md`. */
function linhasDoRegistro() {
  if (!existsSync(REGISTRO)) return [];
  const saida = [];
  for (const l of readFileSync(REGISTRO, 'utf8').split('\n')) {
    if (!l.trim().startsWith('|')) continue;
    const cols = l.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 4) continue;
    if (/^-+$/.test(cols[0]) || /^arquivo$/i.test(cols[0])) continue;
    saida.push({ arquivo: cols[0].replace(/`/g, ''), dono: cols[1], prazo: cols[2], motivo: cols[3] ?? '' });
  }
  return saida;
}

function analisar() {
  const achados = [];
  const codigo = skipsNoCodigo();
  const registro = linhasDoRegistro();

  for (const s of codigo) {
    if (!s.motivo) {
      achados.push({
        kind: 'skip-sem-quarentena',
        line: s.linha,
        arquivo: s.arquivo,
        msg: 'skip/todo sem marcador `// quarantena: <motivo> | dono: <quem> | prazo: AAAA-MM-DD` acima da linha',
      });
      continue;
    }
    const naTabela = registro.some((r) => r.arquivo === s.arquivo);
    if (!naTabela) {
      achados.push({
        kind: 'quarentena-fora-do-registro',
        line: s.linha,
        arquivo: s.arquivo,
        msg: `marcador existe mas nao ha linha em tests/QUARANTENA.md para ${s.arquivo}`,
      });
    }
    if (s.prazo < HOJE) {
      achados.push({
        kind: 'quarentena-vencida',
        line: s.linha,
        arquivo: s.arquivo,
        msg: `prazo ${s.prazo} venceu (hoje ${HOJE}) - corrija o teste ou renove a quarentena com justificativa`,
      });
    }
  }

  for (const r of registro) {
    if (r.prazo < HOJE) {
      achados.push({
        kind: 'quarentena-vencida',
        line: 0,
        arquivo: r.arquivo,
        msg: `linha do registro com prazo ${r.prazo} vencido (hoje ${HOJE})`,
      });
    }
    if (!codigo.some((s) => s.arquivo === r.arquivo)) {
      achados.push({
        kind: 'registro-obsoleto',
        line: 0,
        arquivo: r.arquivo,
        msg: 'linha em tests/QUARANTENA.md sem skip correspondente no codigo - remover a linha',
      });
    }
  }

  return achados;
}

const achados = analisar();

if (SAIDA_JSON) {
  console.log(JSON.stringify({ hoje: HOJE, skips: skipsNoCodigo(), registro: linhasDoRegistro(), achados }, null, 2));
  process.exit(achados.length === 0 ? 0 : 1);
}

if (achados.length === 0) {
  const total = skipsNoCodigo().length;
  console.log(`\u2705 test-quarantine: ${total} quarentena(s) vigiada(s), nenhum achado.`);
  process.exit(0);
}

console.error(`\u274c test-quarantine: ${achados.length} achado(s):\n`);
for (const a of achados) {
  const onde = a.line > 0 ? `${a.arquivo}:${a.line}` : a.arquivo;
  console.error(`  \u2022 [${a.kind}] ${onde}`);
  console.error(`      ${a.msg}`);
}
console.error('\nFormato do marcador: // quarantena: <motivo> | dono: <quem> | prazo: AAAA-MM-DD');
process.exit(1);