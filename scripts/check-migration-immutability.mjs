#!/usr/bin/env node
/**
 * check-migration-immutability
 * --------------------------------------------------------------
 * Gate de CI que falha se um PR editar ou remover um arquivo de
 * migration que já existe na branch-base (normalmente `origin/main`).
 *
 * Por quê:
 *   O Supabase rastreia migration aplicada por NOME de arquivo, não por
 *   conteúdo (tabela `supabase_migrations.schema_migrations`). Editar um
 *   arquivo já mesclado — mesmo só pra "completar" um recurso — não faz
 *   o banco reaplicar nada: o arquivo no disco e o schema real divergem
 *   silenciosamente. Isso já aconteceu de verdade neste repositório
 *   (PR #7, 2026-09-13): cinco migrations do PR #6 foram editadas
 *   in-place num worktree antes de irem para produção; o problema só foi
 *   pego por revisão manual, não por CI. Ver
 *   docs/correcoes-validacao-2026-09-13.md.
 *
 * Regra: qualquer arquivo em `supabase/migrations/*.sql` presente na
 * branch-base não pode ser modificado nem removido. Arquivo novo é
 * sempre permitido — é assim que se corrige ou complementa algo que já
 * foi mesclado (ver docs/plano-melhorias-50-etapas.md, etapa 14).
 *
 * Excecao: mover um arquivo intacto (100% de similaridade, sem edicao) para
 * `supabase/migrations_archive/` NAO conta como remocao. E o arquivamento de
 * migration `superada` (nunca aplicada, capacidade movida para outra) — ver
 * docs/plano-implementacao/plano-reconciliacao-50-etapas.md, Etapa 9, e o
 * precedente em supabase/migrations_archive/2025/README.md. O `git diff` para
 * essa deteccao nao pode ser restrito so a MIGRATIONS_DIR: um pathspec limita
 * os dois lados do rename a um so caminho e a dupla vira um D (removido) +
 * um A (fora do escopo, invisivel) em vez de um R — por isso o diff abaixo
 * roda sem pathspec e o filtro de relevancia e feito depois, em codigo.
 *
 * Uso local:
 *   node scripts/check-migration-immutability.mjs
 *   MIGRATION_BASE_REF=origin/main node scripts/check-migration-immutability.mjs
 *
 * Uso CI (precisa de `fetch-depth: 0` no checkout):
 *   - name: Migration immutability gate
 *     run: node scripts/check-migration-immutability.mjs
 */
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const MIGRATIONS_DIR = "supabase/migrations/";
const ARCHIVE_DIR = "supabase/migrations_archive/";

function runGit(args) {
  return spawnSync("git", args, { cwd: ROOT, encoding: "utf8", shell: false });
}

function verifiedRef(candidate) {
  if (!candidate) return null;
  // `^{commit}` + --quiet: um SHA de 40 hex sem objeto (ex.: GITHUB_EVENT_BEFORE=000...0 no
  // primeiro push) passa no `--verify` puro e depois quebrava o `git diff`; aqui cai no próximo candidato.
  const result = runGit(["rev-parse", "--verify", "--quiet", `${candidate}^{commit}`]);
  return result.status === 0 ? result.stdout.trim() : null;
}

function resolveBaseCommit() {
  const candidates = [
    process.env.MIGRATION_BASE_REF,
    process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : null,
    process.env.GITHUB_EVENT_BEFORE,
    "origin/main",
    "HEAD^",
  ];
  const head = verifiedRef("HEAD");
  for (const candidate of candidates) {
    const sha = verifiedRef(candidate);
    if (sha && sha !== head) {
      // Compara com o ponto em que o branch saiu da base. Contra a ponta da base, uma migration
      // NOVA mergeada depois na main aparecia como "removida" num branch local atrasado.
      const mergeBase = runGit(["merge-base", sha, "HEAD"]);
      const fork = mergeBase.status === 0 ? mergeBase.stdout.trim() : "";
      return { ref: candidate, sha: fork && fork !== head ? fork : sha };
    }
  }
  return null;
}

const base = resolveBaseCommit();
if (!base) {
  console.log(
    "❌ Não foi possível resolver uma base distinta de HEAD para validar a imutabilidade das migrations.",
  );
  process.exit(1);
}

// Sem pathspec: um rename so aparece como R quando o diff ve os dois lados.
// Score mínimo 1% (-M1%) ainda entrega score real, so nao teto em 50% default.
const diff = runGit(["diff", "--name-status", "--diff-filter=MDRT", "-M1%", base.sha]);
if (diff.status !== 0) {
  console.error("❌ git diff falhou:", diff.stderr);
  process.exit(1);
}

const allLines = diff.stdout
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const violations = [];
for (const line of allLines) {
  const [status, ...paths] = line.split("\t");
  const isRename = status.startsWith("R");
  const oldPath = paths[0];
  const newPath = isRename ? paths[1] : paths[0];
  const touchesMigrations = oldPath.startsWith(MIGRATIONS_DIR) || newPath.startsWith(MIGRATIONS_DIR);
  if (!touchesMigrations) continue;

  if (isRename) {
    const score = Number(status.slice(1));
    const archivedIntact = score === 100 && newPath.startsWith(ARCHIVE_DIR);
    if (archivedIntact) continue;
    // -M1% pode parear um arquivo removido fora de supabase/migrations/ com uma
    // migration NOVA parecida (ex.: edge function antiga com SQL vs migration).
    // A origem nao era migration: é arquivo novo, sempre permitido.
    if (!oldPath.startsWith(MIGRATIONS_DIR) && newPath.startsWith(MIGRATIONS_DIR) && !newPath.startsWith(ARCHIVE_DIR)) continue;
    violations.push({ verb: "renomeado", path: `${oldPath} -> ${newPath}` });
    continue;
  }
  const verb = status.startsWith("M") ? "modificado" : status.startsWith("D") ? "removido" : "tipo alterado";
  violations.push({ verb, path: oldPath });
}

if (violations.length === 0) {
  console.log(`✅ Nenhuma migration existente em ${base.ref} foi modificada ou removida.`);
  process.exit(0);
}

console.error(
  `❌ ${violations.length} migration(s) já presente(s) em ${base.ref} foram alteradas ou removidas — isso NÃO reaplica no banco, só gera drift entre o arquivo e o schema real:\n`,
);
for (const { verb, path } of violations) {
  console.error(`   ${verb.padEnd(10)} ${path}`);
}
console.error(
  "\nCrie uma migration NOVA com o delta em vez de editar a existente. Ver docs/plano-melhorias-50-etapas.md (etapa 14) e docs/correcoes-validacao-2026-09-13.md.\n" +
    `Para arquivar uma migration superada: git mv intacto para ${ARCHIVE_DIR} (100% de similaridade).`,
);
process.exit(1);
