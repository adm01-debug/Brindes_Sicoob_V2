#!/usr/bin/env node
/**
 * check-migration-safety
 * --------------------------------------------------------------
 * QA-41 — lint de CONTEUDO das migrations que o PR traz.
 *
 * O `check-migration-immutability.mjs` já impede editar migration mesclada.
 * Ninguém olhava o que a migration NOVA faz. Uma migration perigosa
 * (DROP TABLE sem ADR, CREATE INDEX travando tabela grande, SECURITY DEFINER
 * sem search_path) chegava ao banco sem nenhum gate.
 *
 * Escopo: só arquivos NOVOS em `supabase/migrations/` em relação à base
 * (origin/main). Migration já mesclada é imutável por outra regra — não faz
 * sentido repoensar as antigas, que já rodaram.
 *
 * Regras:
 *   1. drop-sem-adr        DROP TABLE / DROP COLUMN / TRUNCATE sem referência
 *                          a uma ADR (`// ADR` não existe em SQL: use o
 *                          comentário `-- ADR: <caminho>` no mesmo arquivo).
 *   2. index-sem-concurrently  CREATE INDEX (sem CONCURRENTLY) numa tabela
 *                          que já existe. Trava escrita durante o build.
 *   3. security-definer-sem-search-path  função SECURITY DEFINER sem
 *                          `SET search_path` — vetor clássico de privilege
 *                          escalation.
 *   4. alter-column-type   ALTER COLUMN ... TYPE sem `USING` em tabela
 *                          existente: falha ou reescreve a tabela inteira.
<<<<<<< HEAD
 *   5. rename-sem-expand   RENAME COLUMN / RENAME TO em tabela existente
 *                          (DOC-45, ADR 0009): código antigo que ainda roda no
 *                          deploy contínuo quebra no instante em que a coluna
 *                          muda de nome. O caminho é expand & contract: coluna
 *                          nova + trigger de sincronismo, deploy, e só depois
 *                          um PR de contrato remove a antiga.
=======
>>>>>>> f3d66b3a5 (feat(resgate): recupera trabalho t087 e completa libs da UI)
 *
 * Allowlist: comentário `-- migration-safety-allow: <razão>` na linha ou na
 * linha imediatamente acima.
 *
 * Uso:
 *   node scripts/check-migration-safety.mjs
 *   MIGRATION_BASE_REF=origin/main node scripts/check-migration-safety.mjs
 *   node scripts/check-migration-safety.mjs --json
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = process.cwd();
const MIGRATIONS_DIR = 'supabase/migrations';
const BASE_REF = process.env.MIGRATION_BASE_REF || 'origin/main';
const RE_ALLOW = /--\s*migration-safety-allow\s*:\s*\S+/;
const RE_ADR = /--\s*ADR\s*:\s*\S+/;
<<<<<<< HEAD
// DOC-45 — ADR 0009. Aceita a forma direta e a quebra de linha do pg_dump/editor:
//   ALTER TABLE x RENAME COLUMN a TO b;
//   ALTER TABLE x (quebra de linha) RENAME TO y;
const RE_RENAME = /\brename\s+(column\s+[\w".]+\s+to\s+[\w".]+|to\s+[\w".]+)/gi;
=======
>>>>>>> f3d66b3a5 (feat(resgate): recupera trabalho t087 e completa libs da UI)

/**
 * @param {string} nome
 * @param {string} sql
 * @returns {{rule: string, line: number, snippet: string}[]}
 */
export function analisarMigration(nome, sql) {
  const achados = [];
  const linhas = sql.split('\n');
  const temAdr = RE_ADR.test(sql);

  // CREATE TABLE dentro do arquivo = tabela nasce aqui, não existe antes.
  const tabelasNovas = new Set();
  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."]+)/gi)) {
    tabelasNovas.add(m[1].replace(/"/g, '').split('.').pop().toLowerCase());
  }

  const permitido = (i) =>
    RE_ALLOW.test(linhas[i]) || (i > 0 && RE_ALLOW.test(linhas[i - 1]));

  for (let i = 0; i < linhas.length; i++) {
    const raw = linhas[i];
    const l = raw.replace(/--.*$/, '').trim();
    if (!l) continue;

    // 1. DROP destrutivo sem ADR
    if (/\bdrop\s+(table|column)\b|\btruncate\b/i.test(l) && !temAdr && !permitido(i)) {
      achados.push({ rule: 'drop-sem-adr', line: i + 1, snippet: l });
      continue;
    }

    // 2. CREATE INDEX sem CONCURRENTLY em tabela preexistente
    if (/^create\s+(unique\s+)?index\b/i.test(l) && !/concurrently/i.test(l)) {
      const alvo = (l.match(/\bon\s+(?:only\s+)?([\w."]+)/i) || [])[1];
      const tabela = alvo ? alvo.replace(/"/g, '').split('.').pop().toLowerCase() : null;
      if (tabela && !tabelasNovas.has(tabela) && !permitido(i)) {
        achados.push({ rule: 'index-sem-concurrently', line: i + 1, snippet: l });
      }
      continue;
    }

    // 3. ALTER COLUMN TYPE sem USING em tabela preexistente
    if (/alter\s+column\s+\S+\s+(set\s+data\s+)?type\b/i.test(l) && !/\busing\b/i.test(l)) {
      const alvo = (l.match(/alter\s+table\s+(?:if\s+exists\s+)?([\w."]+)/i) || [])[1];
      const tabela = alvo ? alvo.replace(/"/g, '').split('.').pop().toLowerCase() : null;
      if (tabela && !tabelasNovas.has(tabela) && !permitido(i)) {
        achados.push({ rule: 'alter-column-type', line: i + 1, snippet: l });
      }
      continue;
    }

    // 4. SECURITY DEFINER sem SET search_path — olha o corpo até o próximo `$$`
    if (/security\s+definer/i.test(sql)) {
      // tratado fora do laço, por função
    }
  }

  // 4 (por função): para cada CREATE FUNCTION ... SECURITY DEFINER, verifica search_path
  const reFuncao = /create\s+(or\s+replace\s+)?function\s+([\w."]+)[\s\S]*?\$\$/gi;
  for (const m of sql.matchAll(reFuncao)) {
    const inicio = m.index ?? 0;
    const texto = sql.slice(inicio, inicio + 4000);
    if (!/security\s+definer/i.test(texto)) continue;
    // a linha de SET search_path costuma vir antes do $$ do corpo
    const cabecalho = texto.slice(0, texto.indexOf('$$'));
    if (/search_path/i.test(cabecalho)) continue;
    const linha = sql.slice(0, inicio).split('\n').length;
    if (linhas[linha - 1] && RE_ALLOW.test(linhas[linha - 1])) continue;
    achados.push({
      rule: 'security-definer-sem-search-path',
      line: linha,
      snippet: `create function ${m[2]} … security definer (sem SET search_path)`,
    });
  }

<<<<<<< HEAD
  // 5 (DOC-45 / ADR 0009): RENAME em tabela que já existia.
  // Percorre o arquivo agrupando por ALTER TABLE: cada cláusula RENAME pertence
  // ao ALTER TABLE mais próximo acima.
  let tabelaCorrente = null;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i].replace(/--.*$/, '');
    const mAlter = l.match(/alter\s+table\s+(?:if\s+exists\s+)?([\w."]+)/i);
    if (mAlter) tabelaCorrente = mAlter[1].replace(/"/g, '').split('.').pop().toLowerCase();
    else if (/^\s*(create|drop|comment|insert|update|grant|revoke)\b/i.test(l)) tabelaCorrente = null;

    if (!RE_RENAME.test(l)) continue;
    RE_RENAME.lastIndex = 0;
    if (!tabelaCorrente || tabelasNovas.has(tabelaCorrente)) continue;
    if (permitido(i)) continue;
    achados.push({ rule: 'rename-sem-expand', line: i + 1, snippet: l.trim() });
  }

=======
>>>>>>> f3d66b3a5 (feat(resgate): recupera trabalho t087 e completa libs da UI)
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
    console.error(`check-migration-safety: nao consegui diffar contra ${BASE_REF}: ${e.message}`);
    // Sem base (ex.: primeira run na main) nao ha o que auditar; nao falha o CI.
    return null;
  }
}

// Só roda como CLI; importado por teste, expõe apenas `analisarMigration`.
if (import.meta.url === `file://${process.argv[1]}`) {
  const asJson = process.argv.includes('--json');
  const arquivos = migrationsNovas();

  if (arquivos === null) {
    console.log('check-migration-safety: base indisponivel, nada a auditar.');
    process.exit(0);
  }

  const violacoes = [];
  for (const rel of arquivos) {
    let sql;
    try { sql = readFileSync(join(ROOT, rel), 'utf8'); } catch { continue; }
    for (const a of analisarMigration(rel, sql)) violacoes.push({ file: rel, ...a });
  }

  if (asJson) {
    console.log(JSON.stringify({ ok: violacoes.length === 0, base: BASE_REF, auditoradas: arquivos, violations: violacoes }, null, 2));
  } else if (arquivos.length === 0) {
    console.log(`✅ migration-safety: nenhuma migration nova em ${MIGRATIONS_DIR} contra ${BASE_REF}.`);
  } else if (violacoes.length === 0) {
    console.log(`✅ migration-safety: ${arquivos.length} migration(s) nova(s) auditada(s), nenhum achado.`);
  } else {
    console.error(`❌ migration-safety: ${violacoes.length} achado(s):\n`);
    for (const v of violacoes) {
      console.error(`  • [${v.rule}] ${v.file}:${v.line}\n      ${v.snippet}`);
    }
    console.error('\nAllowlist por linha: -- migration-safety-allow: <razão>');
    console.error('DROP exige ADR: -- ADR: docs/<caminho>.md no arquivo.\n');
  }
  process.exit(violacoes.length === 0 ? 0 : 1);
}
