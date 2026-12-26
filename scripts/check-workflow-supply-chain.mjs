#!/usr/bin/env node
/**
 * check-workflow-supply-chain
 * --------------------------------------------------------------
 * QA-35 — guarda de cadeia de suprimentos dos workflows.
 *
 * As quatro ferramentas já existiam (gitleaks em security.yml, CodeQL em
 * codeql.yml, dependabot.yml e npm audit em security.yml). O que faltava era
 * a GUARDA: nada impedia alguém de acrescentar amanhã um
 * `uses: some/action@v1` (tag móvel, o autor pode reapontar para código
 * malicioso) num workflow que tem segredos de produção.
 *
 * Regras:
 *   1. action-sem-sha            `uses:` de action de terceiro precisa de SHA
 *                                completo de 40 hex. `.github/workflows/x.yml`
 *                                (chamada local) e `docker://` ficam fora.
 *   2. permissions-ausente       todo workflow declara `permissions:` — sem
 *                                isso herda o default do repositório, que pode
 *                                ser leitura/escrita em tudo.
 *   3. permissao-escrita-ampla   `permissions: write-all` é proibido.
 *   4. pull-request-target       `on: pull_request_target` executa código do
 *                                PR com segredos do repositório.
 *   5. checkout-de-pr-com-segredo job que tem segredo e faz checkout precisa
 *                                `persist-credentials: false` — senão o token
 *                                fica no `.git/config` do runner.
 *
 * Allowlist por linha: `# supply-chain-allow: <razão>` na linha ou acima.
 *
 * Uso: node scripts/check-workflow-supply-chain.mjs [--json]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = '.github/workflows';
const RE_SHA = /^[0-9a-f]{40}$/i;
const RE_ALLOW = /#\s*supply-chain-allow\s*:\s*\S+/;

/**
 * Delimita o job ao redor da linha `idx`: do `  <chave>:` de topo de job acima
 * até o próximo, ou o fim do arquivo.
 */
function limitesDoJob(linhas, idx) {
  let inicio = 0;
  for (let i = idx; i >= 0; i--) {
    if (/^  [A-Za-z0-9_-]+:\s*(#.*)?$/.test(linhas[i])) {
      inicio = i;
      break;
    }
  }
  let fim = linhas.length;
  for (let i = idx + 1; i < linhas.length; i++) {
    if (/^  [A-Za-z0-9_-]+:\s*(#.*)?$/.test(linhas[i])) {
      fim = i;
      break;
    }
  }
  return [inicio, fim];
}

function jobUsaSegredo(linhas, idx) {
  const [ini, fim] = limitesDoJob(linhas, idx);
  return /secrets\./.test(linhas.slice(ini, fim).join('\n'));
}

/**
 * @param {string} nome
 * @param {string} yml
 * @returns {{rule: string, line: number, snippet: string}[]}
 */
export function auditarWorkflow(nome, yml) {
  const linhas = yml.split('\n');
  const achados = [];
  const permitido = (i) => RE_ALLOW.test(linhas[i]) || (i > 0 && RE_ALLOW.test(linhas[i - 1]));

  if (!linhas.some((l) => /^permissions:/.test(l))) {
    achados.push({
      rule: 'permissions-ausente',
      line: 1,
      snippet: 'workflow sem bloco `permissions:`',
    });
  }

  for (let i = 0; i < linhas.length; i++) {
    const raw = linhas[i];
    const l = raw.replace(/#.*$/, '').trim();
    if (!l || permitido(i)) continue;

    // 1. uses sem SHA
    const uses = l.match(/^-?\s*uses:\s*(\S+)/);
    if (uses) {
      const ref = uses[1].replace(/^['"]|['"]$/g, '');
      const ehLocal = ref.startsWith('./');
      const ehDocker = ref.startsWith('docker://');
      const versao = ref.split('@')[1] || '';
      if (!ehLocal && !ehDocker && !RE_SHA.test(versao)) {
        achados.push({ rule: 'action-sem-sha', line: i + 1, snippet: l });
      }
    }

    // 3. write-all
    if (/^permissions:\s*write-all\s*$/.test(l)) {
      achados.push({ rule: 'permissao-escrita-ampla', line: i + 1, snippet: l });
    }

    // 4. pull_request_target
    if (/^on:[\s\S]*pull_request_target/.test(l) || /^\s*-?\s*pull_request_target:\s*$/.test(l)) {
      achados.push({ rule: 'pull-request-target', line: i + 1, snippet: l });
    }

    // 5. checkout sem persist-credentials: false quando o mesmo JOB usa segredos.
    //    Escopo é o job, não o arquivo: e2e.yml tem 4 checkouts e só 1 job com
    //    segredo. Marcar o arquivo inteiro daria 17 falsos positivos — e gate
    //    que grita sem razão é gate que se aprende a ignorar.
    if (/uses:\s*actions\/checkout@/.test(l)) {
      if (jobUsaSegredo(linhas, i)) {
        const janela = linhas.slice(i, i + 8).join('\n');
        if (!/persist-credentials:\s*false/.test(janela)) {
          achados.push({ rule: 'checkout-de-pr-com-segredo', line: i + 1, snippet: l });
        }
      }
    }
  }

  return achados.sort((a, b) => a.line - b.line);
}

function arquivos() {
  return readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f)).sort();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const asJson = process.argv.includes('--json');
  const violacoes = [];
  const nomes = arquivos();
  for (const nome of nomes) {
    const yml = readFileSync(join(DIR, nome), 'utf8');
    for (const a of auditarWorkflow(nome, yml)) {
      violacoes.push({ file: `${DIR}/${nome}`, ...a });
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ ok: violacoes.length === 0, auditados: nomes, violations: violacoes }, null, 2));
  } else if (violacoes.length === 0) {
    console.log(`✅ workflow-supply-chain: ${nomes.length} workflow(s) auditado(s), nenhum achado.`);
  } else {
    console.error(`❌ workflow-supply-chain: ${violacoes.length} achado(s):\n`);
    for (const v of violacoes) console.error(`  • [${v.rule}] ${v.file}:${v.line}\n      ${v.snippet}`);
    console.error('\nAllowlist por linha: # supply-chain-allow: <razão>\n');
  }
  process.exit(violacoes.length === 0 ? 0 : 1);
}
