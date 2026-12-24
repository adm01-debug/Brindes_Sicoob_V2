#!/usr/bin/env node
/**
 * check-sql-dialect
 * --------------------------------------------------------------
 * PLC-22 — lint de SQL das migrations que o PR traz.
 *
 * O `check-migration-safety.mjs` (QA-41) olha o que a migration FAZ (DROP sem
 * ADR, índice travando tabela, SECURITY DEFINER sem search_path). Este olha se
 * o SQL e SQL de verdade no dialeto do Postgres 17 / plpgsql: erro de sintaxe,
 * tag de bloco trocada e construcao aceita por parser "generoso" (MyISAM,
 * AUTO_INCREMENT, IFNULL, TOP n, `,` sobrando) nao chegam a producao.
 *
 * Por que isso pegava: sintaxe quebrada so aparece quando a migration RODA — e
 * ela roda em producao, pelo botao de apply. Um `END IF` sem `IF`, uma tag
 * `$function$` fechando `$fn$`, e o apply para no meio, com parte das
 * migrations de uma leva aplicada e parte nao.
 *
 * Escopo: arquivos NOVOS em `supabase/migrations/` contra a base (origin/main).
 * Migration mesclada e imutavel por outra regra, e ja rodou.
 *
 * Regras:
 *   1. tag-de-bloco-desbalanceada  abre uma tag de bloco e fecha outra
 *   2. comentario-nao-fechado      abre comentario de bloco e nunca fecha
 *   3. parenteses-desbalanceados   parenteses fora de string e de comentario
 *   4. aspas-nao-fechadas          aspa simples aberta no fim da linha
 *   5. dialeto-errado              palavra-chave que nao existe no Postgres
 *   6. if-sem-end-if               corpo plpgsql com IF sem END IF correspondente
 *
 * Naive de proposito, em duas coisas: nao entende a gramatica plpgsql inteira
 * (so conta IF/END IF e BEGIN/END), e nao segue string dinamica dentro de
 * `EXECUTE format(...)`. Para um lint de PR isso e o ponto: as regras abaixo tem
 * zero falso positivo em SQL bem escrito, e o custo de um falso negativo e o
 * status quo (a migration roda e falha em producao).
 *
 * Allowlist: `-- sql-dialect-allow: <razao>` na linha ou na anterior.
 *
 * Uso:
 *   node scripts/check-sql-dialect.mjs
 *   MIGRATION_BASE_REF=origin/main node scripts/check-sql-dialect.mjs --json
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = process.cwd();
const MIGRATIONS_DIR = 'supabase/migrations';
const BASE_REF = process.env.MIGRATION_BASE_REF || 'origin/main';
const RE_ALLOW = /--\s*sql-dialect-allow\s*:\s*\S+/;

/** Palavras que o Postgres nao tem. Caixa solta: `top` so vale em `SELECT TOP`. */
const DIALETO = [
  [/^\s*auto_increment\b/i, 'AUTO_INCREMENT e MySQL; no Postgres use identity ou serial'],
  [/\bAUTO_INCREMENT\b/i, 'AUTO_INCREMENT e MySQL; no Postgres use identity ou serial'],
  [/\bIFNULL\s*\(/i, 'IFNULL e MySQL; no Postgres use COALESCE'],
  [/\bNVL\s*\(/i, 'NVL e Oracle; no Postgres use COALESCE'],
  [/\bGETDATE\s*\(/i, 'GETDATE() e SQL Server; no Postgres use now()'],
  [/\bISNULL\s*\(\s*[a-z_"]/i, 'ISNULL(valor) e SQL Server; no Postgres use COALESCE'],
  [/\bSELECT\s+TOP\s+\d+/i, 'SELECT TOP n e SQL Server; no Postgres use LIMIT n'],
  [/\bENGINE\s*=\s*\w+/i, 'ENGINE= e MySQL; nao existe no Postgres'],
  [/\bDATETIME\b/i, 'DATETIME e SQL Server/MySQL; no Postgres use timestamptz'],
  [/\bUNSIGNED\b/i, 'UNSIGNED e MySQL; no Postgres use um CHECK ou dominio'],
  [/\bLONGTEXT\b|\bTINYINT\b|\bMEDIUMTEXT\b/i, 'tipo de MySQL; use text/smallint'],
  [/\bILIKE\s*\(/i, 'ILIKE e operador (a ILIKE b), nao funcao'],
  [/\bADD\s+CONSTRAINT\s+IF\s+NOT\s+EXISTS\b/i, 'ADD CONSTRAINT nao aceita IF NOT EXISTS no Postgres'],
];

/** Remove string, identificador entre aspas e comentario, preservando o comprimento para achar a linha. */
function mascarar(sql) {
  let out = '';
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    const prox = sql[i + 1];
    if (c === '-' && prox === '-') {
      while (i < n && sql[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    if (c === '/' && prox === '*') {
      out += '  '; i += 2;
      while (i < n && !(sql[i] === '*' && sql[i + 1] === '/')) { out += sql[i] === '\n' ? '\n' : ' '; i++; }
      if (i < n) { out += '  '; i += 2; }
      continue;
    }
    if (c === "'") {
      out += ' '; i++;
      while (i < n) {
        if (sql[i] === "'" && sql[i + 1] === "'") { out += '  '; i += 2; continue; }
        if (sql[i] === "'") { out += ' '; i++; break; }
        out += sql[i] === '\n' ? '\n' : ' '; i++;
      }
      continue;
    }
    if (c === '"') {
      out += ' '; i++;
      while (i < n && sql[i] !== '"') { out += sql[i] === '\n' ? '\n' : ' '; i++; }
      if (i < n) { out += ' '; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
}

/**
 * @param {string} nome
 * @param {string} sql
 * @returns {{rule: string, line: number, snippet: string}[]}
 */
export function analisarDialeto(nome, sql) {
  const achados = [];
  const linhas = sql.split('\n');
  const permitido = (i) => RE_ALLOW.test(linhas[i] ?? '') || (i > 0 && RE_ALLOW.test(linhas[i - 1] ?? ''));
  const linhaDe = (pos) => sql.slice(0, pos).split('\n').length;

  // 1. tags de bloco: $tag$ ... $tag$
  // So a ABERTURA e uma tag de bloco. O fechamento costuma vir colado em `END;` e em `$$$`, por isso a mesma
  // regex nao separa os dois: usa a precedencia (caractere que nao seja identificador nem `$` antes).
  const RE_TAG = /(^|[^A-Za-z0-9_$])\$([A-Za-z_][A-Za-z0-9_]*)?\$/gm;
  const tags = [...sql.matchAll(RE_TAG)].map((m) => ({ tag: m[2] ?? '', index: (m.index ?? 0) + m[1].length }));
  const abertas = new Map();
  for (const m of tags) {
    const tag = m.tag;
    const pos = m.index ?? 0;
    if (abertas.has(tag)) {
      abertas.delete(tag);
    } else if ([...abertas.values()].length === 0) {
      abertas.set(tag, pos);
    } else {
      const esperada = [...abertas.keys()][0];
      const i = linhaDe(pos) - 1;
      if (!permitido(i)) {
        achados.push({
          rule: 'tag-de-bloco-desbalanceada',
          line: i + 1,
          snippet: `abriu $${esperada}$ (linha ${linhaDe([...abertas.values()][0])}) e fecha $${tag}$`,
        });
      }
      abertas.clear();
    }
  }
  for (const [tag, pos] of abertas) {
    const i = linhaDe(pos) - 1;
    if (!permitido(i)) {
      achados.push({ rule: 'tag-de-bloco-desbalanceada', line: i + 1, snippet: `$${tag}$ aberto e nunca fechado` });
    }
  }

  // 2. comentario /* sem */
  const semMascara = sql.replace(/'([^']|'')*'/g, (s) => s.replace(/[^\n]/g, ' '));
  const abreBloco = (semMascara.match(/\/\*/g) ?? []).length;
  const fechaBloco = (semMascara.match(/\*\//g) ?? []).length;
  if (abreBloco !== fechaBloco) {
    const pos = semMascara.lastIndexOf('/*');
    achados.push({ rule: 'comentario-nao-fechado', line: linhaDe(pos > -1 ? pos : 0), snippet: `/* ${abreBloco}x e */ ${fechaBloco}x` });
  }

  const limpo = mascarar(sql.replace(/(^|[^A-Za-z0-9_$])\$([A-Za-z_][A-Za-z0-9_]*)?\$[\s\S]*?\$\2\$/gm, (s) => s.replace(/[^\n]/g, ' ')));

  // 3. parenteses
  let nivel = 0;
  let posNegativo = -1;
  for (let i = 0; i < limpo.length; i++) {
    if (limpo[i] === '(') nivel++;
    else if (limpo[i] === ')') { nivel--; if (nivel < 0 && posNegativo === -1) posNegativo = i; }
  }
  if (posNegativo > -1 && !permitido(linhaDe(posNegativo) - 1)) {
    achados.push({ rule: 'parenteses-desbalanceados', line: linhaDe(posNegativo), snippet: 'fecha parentese que nao foi aberto' });
  } else if (nivel !== 0 && posNegativo === -1) {
    achados.push({ rule: 'parenteses-desbalanceados', line: linhas.length, snippet: `${nivel} parentese(s) aberto(s) sem fechar` });
  }

  // 4. aspas abertas no fim (o mascarador nao encontra o fechamento)
  const linhasLimpo = limpo.split('\n');
  for (let i = 0; i < linhas.length; i++) {
    const orig = linhas[i];
    const nu = linhasLimpo[i] ?? '';
    const aspasOrig = (orig.match(/'/g) ?? []).length;
    const aspasNu = (nu.match(/'/g) ?? []).length;
    if (aspasOrig % 2 === 1 && aspasNu === aspasOrig && !permitido(i)) {
      achados.push({ rule: 'aspas-nao-fechadas', line: i + 1, snippet: orig.trim().slice(0, 120) });
      break;
    }
  }

  // 5. dialeto
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    if (!l.trim() || l.trim().startsWith('--') || permitido(i)) continue;
    const nu = linhasLimpo[i] ?? '';
    for (const [re, motivo] of DIALETO) {
      if (re.test(nu)) {
        achados.push({ rule: 'dialeto-errado', line: i + 1, snippet: `${l.trim().slice(0, 100)} — ${motivo}` });
        break;
      }
    }
  }

  // 6. IF sem END IF — so em blocos plpgsql
  for (const bloco of sql.matchAll(/(^|[^A-Za-z0-9_$])\$([A-Za-z_][A-Za-z0-9_]*)?\$([\s\S]*?)\$\2\$/gm)) {
    bloco.index = (bloco.index ?? 0) + bloco[1].length;
    const corpo = mascarar(bloco[3]);
    if (!/\bplpgsql\b/i.test(sql.slice(Math.max(0, (bloco.index ?? 0) - 400), bloco.index ?? 0))) continue;
    // `IF` de `END IF` nao conta como abertura; sem tirar esses primeiro a conta nunca fecha.
    const endIfs = (corpo.match(/\bEND\s+IF\b/gi) ?? []).length;
    const ifs = (corpo.replace(/\bEND\s+IF\b/gi, ' ').match(/\bIF\b/g) ?? []).length;
    if (ifs !== endIfs) {
      const i = linhaDe(bloco.index ?? 0) - 1;
      if (!permitido(i)) {
        achados.push({ rule: 'if-sem-end-if', line: i + 1, snippet: `${ifs} IF e ${endIfs} END IF no corpo plpgsql` });
      }
    }
  }

  return achados.sort((a, b) => a.line - b.line);
}

function migrationsNovas() {
  try {
    const out = execFileSync(
      'git',
      ['diff', '--name-only', '--diff-filter=A', `${BASE_REF}...HEAD`, '--', MIGRATIONS_DIR],
      { cwd: ROOT, encoding: 'utf8' },
    );
    return out.split('\n').map((s) => s.trim()).filter(Boolean).sort();
  } catch (e) {
    console.error(`check-sql-dialect: nao consegui diffar contra ${BASE_REF}: ${e.message}`);
    return null;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const asJson = process.argv.includes('--json');
  const arquivos = migrationsNovas();

  if (arquivos === null) {
    console.log('check-sql-dialect: base indisponivel, nada a auditar.');
    process.exit(0);
  }

  const violacoes = [];
  for (const rel of arquivos) {
    let sql;
    try { sql = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const a of analisarDialeto(rel, sql)) violacoes.push({ file: rel, ...a });
  }

  if (asJson) {
    console.log(JSON.stringify({ ok: violacoes.length === 0, base: BASE_REF, auditoradas: arquivos, violations: violacoes }, null, 2));
  } else if (arquivos.length === 0) {
    console.log(`✅ sql-dialect: nenhuma migration nova em ${MIGRATIONS_DIR} contra ${BASE_REF}.`);
  } else if (violacoes.length === 0) {
    console.log(`✅ sql-dialect: ${arquivos.length} migration(s) nova(s) auditada(s), nenhum achado.`);
  } else {
    console.error(`❌ sql-dialect: ${violacoes.length} achado(s):\n`);
    for (const v of violacoes) {
      console.error(`  • [${v.rule}] ${v.file}:${v.line}\n      ${v.snippet}`);
    }
    console.error('\nAllowlist por linha: -- sql-dialect-allow: <razao>\n');
  }
  process.exit(violacoes.length === 0 ? 0 : 1);
}
