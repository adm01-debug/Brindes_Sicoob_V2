#!/usr/bin/env node
/**
 * Gera `docs/DATA_DICTIONARY_GERADO.md` a partir de `supabase/schema-baseline.sql`.
 *
 * DB-04: o dicionario manual (`docs/DATA_DICTIONARY.md`, 17/04/2026) mostrava 42
 * tabelas e "80+ policies" enquanto o banco tem 269 tabelas e ~680 policies. Quem
 * lia o documento trabalhava sobre um mapa errado.
 *
 * A fonte e o baseline versionado (gerado do banco oficial por
 * `scripts/db/dump-schema-baseline.mjs`), nao o banco em si: assim o documento
 * pode ser gerado e conferido na CI, sem credencial.
 *
 * Uso:
 *   node scripts/docs/gerar-dicionario-de-dados.mjs          # escreve o arquivo
 *   node scripts/docs/gerar-dicionario-de-dados.mjs --check  # exit 1 se defasado
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "../..");
const BASELINE = resolve(RAIZ, "supabase/schema-baseline.sql");
const SAIDA = resolve(RAIZ, "docs/DATA_DICTIONARY_GERADO.md");

/** Extrai tabelas e colunas do dump. */
export function extrairTabelas(sql) {
  const tabelas = new Map();
  const re = /CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+) \(([\s\S]*?)\n\);/g;
  let m;
  while ((m = re.exec(sql)) !== null) {
    const [, nome, corpo] = m;
    const colunas = corpo
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !/^(CONSTRAINT|PRIMARY|UNIQUE|FOREIGN|CHECK|EXCLUDE)\b/i.test(l))
      .map((l) => {
        const col = l.match(/^([a-z0-9_]+)\s+(.+?),?$/i);
        if (!col) return null;
        return { nome: col[1], tipo: col[2].replace(/,$/, "") };
      })
      .filter(Boolean);
    tabelas.set(nome, colunas);
  }
  return tabelas;
}

/**
 * Conta policies por tabela.
 *
 * So conta `CREATE POLICY` no inicio de linha (coluna 0): o dump traz as policies
 * reais assim. Ocorrencias indentadas dentro de funcoes plpgsql criam policies de
 * PARTICoes do audit log num loop e nao representam policy propria de tabela.
 */
export function extrairPolicies(sql) {
  const porTabela = new Map();
  const re = /^CREATE POLICY\s+.*?\sON\s+public\.([a-z0-9_]+)/gim;
  let m;
  while ((m = re.exec(sql)) !== null) {
    porTabela.set(m[1], (porTabela.get(m[1]) ?? 0) + 1);
  }
  return porTabela;
}

export function gerar(sql) {
  const tabelas = extrairTabelas(sql);
  const policies = extrairPolicies(sql);
  const totalPolicies = [...policies.values()].reduce((a, b) => a + b, 0);

  const linhas = [];
  linhas.push("# Dicionário de dados (gerado do schema)");
  linhas.push("");
  linhas.push("> **Arquivo gerado.** Não edite à mão: rode `node scripts/docs/gerar-dicionario-de-dados.mjs`.");
  linhas.push("> Fonte: `supabase/schema-baseline.sql` (schema-only, extraído do banco oficial por");
  linhas.push("> `scripts/db/dump-schema-baseline.mjs`). A CI reprova se este arquivo ficar defasado.");
  linhas.push("");
  linhas.push(`**Tabelas em \`public\`:** ${tabelas.size} · **Policies de RLS:** ${totalPolicies} · **Tabelas com RLS:** ${policies.size}`);
  linhas.push("");
  linhas.push("## Convenções");
  linhas.push("");
  linhas.push("- Toda tabela tem `id UUID PK DEFAULT gen_random_uuid()`; a maioria tem `created_at`/`updated_at`.");
  linhas.push("- `user_id UUID` referencia `auth.users` (sem FK declarada).");
  linhas.push("- Tabelas com `version INTEGER` usam locking otimista (trigger `increment_row_version`).");
  linhas.push("");
  linhas.push("## Índice de tabelas");
  linhas.push("");
  linhas.push("| Tabela | Colunas | Policies |");
  linhas.push("|--------|---------|----------|");
  const nomes = [...tabelas.keys()].sort();
  for (const nome of nomes) {
    const n = policies.get(nome) ?? 0;
    linhas.push(`| [\`${nome}\`](#${nome}) | ${tabelas.get(nome).length} | ${n > 0 ? n : "—"} |`);
  }
  linhas.push("");
  linhas.push("## Colunas por tabela");
  linhas.push("");
  for (const nome of nomes) {
    linhas.push(`### ${nome}`);
    linhas.push("");
    linhas.push("| Coluna | Tipo |");
    linhas.push("|--------|------|");
    for (const c of tabelas.get(nome)) {
      linhas.push(`| \`${c.nome}\` | \`${c.tipo.replace(/\|/g, "\\|")}\` |`);
    }
    const n = policies.get(nome) ?? 0;
    linhas.push("");
    linhas.push(n > 0 ? `**RLS:** ${n} policy(ies).` : "**RLS:** sem policy — acessível apenas por service_role.");
    linhas.push("");
  }
  return linhas.join("\n");
}

const sql = readFileSync(BASELINE, "utf8");
const esperado = gerar(sql);

if (process.argv.includes("--check")) {
  let atual = "";
  try { atual = readFileSync(SAIDA, "utf8"); } catch { /* arquivo ainda não existe */ }
  if (atual !== esperado) {
    console.error("DATA_DICTIONARY_GERADO.md defasado. Rode: node scripts/docs/gerar-dicionario-de-dados.mjs");
    process.exit(1);
  }
  console.log("Dicionário de dados em dia.");
} else {
  writeFileSync(SAIDA, esperado);
  const t = extrairTabelas(sql).size;
  const p = [...extrairPolicies(sql).values()].reduce((a, b) => a + b, 0);
  console.log(`Gerado ${SAIDA}: ${t} tabelas, ${p} policies.`);
}
