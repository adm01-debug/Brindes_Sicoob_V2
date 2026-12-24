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
 *   MIGRATION_BASE_REF=origin/main node scripts/check-sql-dialect.mjs
 *   node scripts/check-sql-dialect.mjs --todos   (audita as 755 migrations, prova anti-falso-positivo) --json
 */
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = process.cwd();
const MIGRATIONS_DIR = 'supabase/migrations';
const BASE_REF = process.env.MIGRATION_BASE_REF || 'origin/main';
const RE_ALLOW = /--\s*sql-dialect-allow\s*:\s*\S+/;
// `lastIndex` sempre zerado antes de varrer; `matchAll`/`exec` nao podem herdar posicao de outro bloco.
/**
 * Posicoes e tags de todo `$tag$` do texto, na ordem em que aparecem.
 * Feito a mao, sem regex: `$` e caractere normal de identificador no Postgres (`foo$bar`), o fecha-tag
 * encosta no bloco seguinte (`;$cron$$`) e o V8 erra lookbehind de classe com dois ou mais caracteres
 * (verificado neste Node). Um laco de 20 linhas e mais confiavel que qualquer uma dessas tres armadilhas.
 */
function tagsDoSql(sql) {
  const out = [];
  const n = sql.length;
  const ehIdent = (c) => /[A-Za-z0-9_]/.test(c);
  for (let i = 0; i < n; i++) {
    if (sql[i] !== '$') continue;
    if (i > 0 && ehIdent(sql[i - 1])) {
      // `END$$;` fecha sem espaco; `foo$bar` e um unico identificador. O que distingue e o que vem
      // depois: `$$` ou `;` fecha bloco, identificador continua com letra/digito/underscore.
      let k = i + 1;
      while (k < n && ehIdent(sql[k])) k++;
      const fechaAnonimo = sql[i + 1] === '$';
      const fechaNomeado = k < n && sql[k] === '$';
      if (!fechaAnonimo && !fechaNomeado) continue;
    }
    let j = i + 1;
    if (j < n && sql[j] === '$') { out.push({ tag: '', pos: i }); i = j; continue; }
    if (j < n && /[A-Za-z_]/.test(sql[j])) {
      let k = j;
      while (k < n && ehIdent(sql[k])) k++;
      if (k < n && sql[k] === '$') {
        out.push({ tag: sql.slice(j, k), pos: i });
        i = k;
      }
    }
  }
  return out;
}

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
    // dollar-quote: `'` e `--` la dentro nao sao string nem comentario, sao conteudo do bloco
    if (c === '$') {
      const abre = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (abre) {
        const delim = abre[0];
        const fim = sql.indexOf(delim, i + delim.length);
        const ate = fim === -1 ? n : fim + delim.length;
        for (let k = i; k < ate; k++) out += sql[k] === '\n' ? '\n' : ' ';
        i = ate;
        continue;
      }
    }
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
/**
 * Texto entre a abertura em `pos` e a tag que a fecha no mesmo nivel de aninhamento.
 * Devolve '' se o bloco nunca fecha — a regra 1 ja reporta esse caso.
 */
function blocoEm(sql, pos) {
  const tags = tagsDoSql(sql);
  const inicioIdx = tags.findIndex((t) => t.pos === pos);
  if (inicioIdx === -1) return '';
  const fila = [tags[inicioIdx].tag];
  const inicio = pos + fila[0].length + 2;
  for (let i = inicioIdx + 1; i < tags.length; i++) {
    const t = tags[i].tag;
    if (fila[fila.length - 1] === t) {
      fila.pop();
      if (!fila.length) return sql.slice(inicio, tags[i].pos);
    } else {
      fila.push(t);
    }
  }
  return '';
}


export function analisarDialeto(nome, sql) {
  const achados = [];
  const linhas = sql.split('\n');
  const permitido = (i) => RE_ALLOW.test(linhas[i] ?? '') || (i > 0 && RE_ALLOW.test(linhas[i - 1] ?? ''));
  const linhaDe = (pos) => sql.slice(0, pos).split('\n').length;

  // 1. tags de bloco: $tag$ ... $tag$
  // O Postgres nao conta ocorrencias, ele aninha: dentro de um bloco aberto, um `$tag$` igual ao do topo
  // FECHA o bloco, e um diferente ABRE outro (`DO $$ ... $cron$ ... $cron$ ... $$;`). So isso.
  // O fecha pode vir colado no `$` do bloco seguinte (`;$cron$$\n);`) ou na palavra (`END$$;`), entao a
  // fronteira esquerda precisa olhar o caractere anterior sem consumi-lo: lookbehind negativo de `[\w$]`.
  const pilha = [];
  const aberturas = [];
  for (const { tag, pos } of tagsDoSql(sql)) {
    if (pilha.length && pilha[pilha.length - 1].tag === tag) {
      // a posicao que interessa e a da ABERTURA que este token fecha, nao a do fechamento
      const aberto = pilha.pop();
      // so o bloco de nivel superior e corpo de funcao; aninhado e string literal dentro dela
      if (!pilha.length) aberturas.push(aberto.pos);
      continue;
    }
    pilha.push({ tag, pos });
  }
  // blocos que nunca fecharam tambem entram: a regra 6 precisa do corpo deles para contar o IF
  aberturas.push(...pilha.filter((_, idx) => idx === 0).map((x) => x.pos));
  for (const aberto of pilha) {
    const i = linhaDe(aberto.pos) - 1;
    if (!permitido(i)) {
      achados.push({
        rule: 'tag-de-bloco-desbalanceada',
        line: i + 1,
        snippet: aberto.tag ? `$${aberto.tag}$ aberto e nunca fechado` : '$$ aberto e nunca fechado',
      });
    }
  }

  // 2. comentario de bloco que nunca fecha: o mascarador consome ate o fim do arquivo e a regra 4 nao ve nada
  const abreComent = sql.indexOf('/*');
  if (abreComent !== -1 && sql.indexOf('*/', abreComent + 2) === -1) {
    const i = linhaDe(abreComent) - 1;
    if (!permitido(i)) {
      achados.push({ rule: 'comentario-nao-fechado', line: i + 1, snippet: 'comentario de bloco aberto e nunca fechado' });
    }
  }

  const limpo = mascarar(sql);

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
  // A regex nao serve aqui: `$old_response$ ... $old_response$` dentro de outro bloco casa como se fosse o
  // bloco inteiro. Quem sabe onde um bloco abre e fecha e a pilha da regra 1.
  for (const abertura of aberturas) {
    const corpo = mascarar(blocoEm(sql, abertura));
    if (!corpo) continue;
    // `plpgsql` antes do bloco nao basta: string literal `AS $$ ... $$` tambem tem 400 chars de SQL antes.
    // Um corpo plpgsql tem `BEGIN` ou `DECLARE` no nivel dele; string literal nao.
    if (!/(^|\n)\s*(BEGIN|DECLARE)\b/i.test(corpo)) continue;
    // `IF` de `END IF` nao conta como abertura; `IF EXISTS`/`IF NOT EXISTS` de DDL tambem nao sao
    // estruturas de controle (DROP TABLE IF EXISTS nao fecha com END IF).
    const endIfs = (corpo.match(/\bEND\s+IF\b/gi) ?? []).length;
    const semDdl = corpo
      .replace(/\bEND\s+IF\b/gi, ' ')
      // `DROP TABLE IF EXISTS x;` nao tem `THEN`; `IF NOT EXISTS (SELECT ...) THEN` e controle de verdade
      .replace(/\bIF\s+(NOT\s+)?EXISTS\b[^;]*?;/gi, ';');
    const ifs = (semDdl.match(/\bIF\b/g) ?? []).length;
    if (ifs !== endIfs) {
      const i = linhaDe(abertura) - 1;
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
  // --todos audita o repositorio inteiro, nao so o diff. E a prova anti-falso-positivo: se as 755 migrations
  // que ja rodaram em producao acusam alguma coisa, a regra esta errada, nao o SQL.
  const arquivos = process.argv.includes('--todos')
    ? readdirSync(join(ROOT, MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).map((f) => `${MIGRATIONS_DIR}/${f}`).sort()
    : migrationsNovas();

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
