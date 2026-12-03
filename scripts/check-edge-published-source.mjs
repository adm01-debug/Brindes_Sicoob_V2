#!/usr/bin/env node
/**
 * Compara o fonte REALMENTE PUBLICADO de cada edge function com o fonte do repo.
 *
 * Por que isto existe: só 34 das funções sobem por `deploy-sicoob-functions.yml`
 * (`AGENTS.md`), e entrar na allowlist significa que o próximo `PUBLICAR` sobe o
 * fonte do repo por cima do que está vivo. Antes de ampliar a allowlist é preciso
 * saber se alguma função foi editada fora do fluxo versionado (dashboard, Lovable):
 * publicar por cima apagaria esse trabalho. Este script responde isso com medição.
 *
 * Fonte da verdade: `GET /v1/projects/<ref>/functions/<slug>/body` devolve um pacote
 * ESZIP2.3 com o fonte de cada módulo que foi publicado.
 *
 * LIMITE DO MÉTODO, que importa para não ler demais no resultado: o artefato
 * publicado é TRANSPILADO — zero anotações de tipo, linhas reformatadas, vírgula
 * final removida. Comparar bytes com o `.ts` do repo acusaria 100% de divergência.
 * Por isso a comparação é em dois níveis que atravessam a transpilação:
 *   - símbolo de execução (binding de import, função, const, class): existe em runtime;
 *   - literal entre aspas simples/duplas: atômico, preservado.
 * Template literal (crase) fica FORA de propósito: a transpilação reflui a
 * indentação do código interpolado dentro dele, e comparar isso dá ~90% de falso
 * positivo. Logo: um valor trocado DENTRO de um template literal, ou um número
 * solto, escapam desta medição. O resultado não é prova byte a byte.
 *
 * Produção é lida, nunca escrita.
 *
 * Uso:
 *   node scripts/check-edge-published-source.mjs            # relatório no stdout
 *   node scripts/check-edge-published-source.mjs --json out.json
 *   node scripts/check-edge-published-source.mjs --slug expert-chat
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_FUNCOES = path.join(RAIZ, 'supabase', 'functions');

/** Projeto oficial (`supabase/config.toml:1`). */
export const PROJETO_OFICIAL = 'cfmzkthhgliqelozlmwu';

/**
 * Lê um pacote ESZIP v2.3 e devolve o fonte de cada módulo.
 *
 * Layout medido em 02/12/2026 no corpo devolvido pela Management API:
 *   magic(8) | u32 optsLen | opts | u32 headerLen | header | u32 npmLen | npm |
 *   u32 sourcesLen | sources | u32 mapsLen | maps
 *
 * As opções vêm `00000100` (sem checksum), e por isso NÃO há hash de 32 bytes
 * entre as seções — a especificação prevê esse hash quando o checksum está ligado.
 *
 * Entrada de header: u32 specLen | spec | u8 kind, e então, por kind:
 *   0 módulo:   u32 srcOff | u32 srcLen | u32 mapOff | u32 mapLen | u8 moduleKind
 *   1 redirect: u32 targetLen | target
 *   2 npm:      u32 id
 */
export function lerEszip(buf) {
  if (!buf.subarray(0, 5).toString('latin1').startsWith('ESZIP')) {
    throw new Error(`não é um pacote eszip: ${JSON.stringify(buf.subarray(0, 16).toString('latin1'))}`);
  }
  let p = 8;
  const optsLen = buf.readUInt32BE(p); p += 4 + optsLen;
  const headerLen = buf.readUInt32BE(p); p += 4;
  const header = buf.subarray(p, p + headerLen); p += headerLen;
  const npmLen = buf.readUInt32BE(p); p += 4 + npmLen;
  const sourcesLen = buf.readUInt32BE(p); p += 4;
  const sources = buf.subarray(p, p + sourcesLen);
  if (sources.length !== sourcesLen) {
    throw new Error(`seção de fontes truncada: ${sources.length} de ${sourcesLen} bytes`);
  }

  const modulos = [];
  let h = 0;
  while (h + 4 <= header.length) {
    const specLen = header.readUInt32BE(h); h += 4;
    const spec = header.subarray(h, h + specLen).toString('utf8'); h += specLen;
    const kind = header.readUInt8(h); h += 1;
    if (kind === 0) {
      const srcOff = header.readUInt32BE(h); h += 4;
      const srcLen = header.readUInt32BE(h); h += 4;
      h += 8 + 1;
      modulos.push({ spec, fonte: srcLen ? sources.subarray(srcOff, srcOff + srcLen) : null });
    } else if (kind === 1) {
      h += 4 + header.readUInt32BE(h);
    } else if (kind === 2) {
      h += 4;
    } else {
      throw new Error(`kind ${kind} desconhecido na entrada ${spec}`);
    }
  }
  return modulos;
}

/**
 * Símbolos que existem em tempo de execução.
 *
 * A âncora NÃO pode ser início de linha: a transpilação cola o fim do bloco de
 * comentário na própria declaração — os dois caracteres que fecham um bloco,
 * depois `export function f(req) {`, na mesma linha. Ancorar em `^` perde essas,
 * o que faz toda função parecer divergente no sentido repo -> produção.
 * `import type { X }` é descartado por inteiro: não existe em runtime.
 */
export function simbolosDeExecucao(fonte) {
  const s = new Set();
  for (const m of fonte.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s*from/g)) {
    if (m[1]) continue;
    for (const parte of m[2].split(',')) {
      if (parte.trim().startsWith('type ')) continue;
      const nome = parte.trim().split(/\s+as\s+/).pop()?.trim();
      if (nome && /^[A-Za-z_$][\w$]*$/.test(nome)) s.add(`import:${nome}`);
    }
  }
  const ancora = '(?:^|[;}]|\\*/)\\s*(?:export\\s+)?';
  for (const m of fonte.matchAll(new RegExp(`${ancora}(?:async\\s+)?function\\s+([A-Za-z_$][\\w$]*)`, 'gm'))) s.add(`fn:${m[1]}`);
  for (const m of fonte.matchAll(new RegExp(`${ancora}(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)`, 'gm'))) s.add(`const:${m[1]}`);
  for (const m of fonte.matchAll(new RegExp(`${ancora}class\\s+([A-Za-z_$][\\w$]*)`, 'gm'))) s.add(`class:${m[1]}`);
  return s;
}

/**
 * Literais entre aspas simples ou duplas, que a transpilação preserva intactos.
 * Template literal e comentário saem antes da varredura: o primeiro é reformatado
 * por dentro, o segundo não é comportamento. Caminho de dependência também sai —
 * a troca de `esm.sh` por `npm:` é migração conhecida, não divergência de conduta.
 */
export function literaisEntreAspas(fonte) {
  const limpo = fonte
    .replace(/`(?:\\.|[^`\\])*`/gs, '``')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    // Literal de expressão regular que contenha aspas desalinha o pareamento e
    // vira "valor" falso — foi o caso de `.replace(/'/g, ...)`. Só os pontos de
    // chamada conhecidos são limpos, para não confundir divisão com regex.
    .replace(/\.(replace|replaceAll|match|matchAll|split|test|search)\(\s*\/(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\n\\])+\/[gimsuyd]*/g, '.$1(/re/');
  const s = new Set();
  for (const m of limpo.matchAll(/'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"/g)) {
    const t = m[1] ?? m[2] ?? '';
    if (t.length < 4) continue;
    if (/^(\.{1,2}\/|npm:|jsr:|node:|https?:\/\/(deno\.land|esm\.sh))/.test(t)) continue;
    s.add(t);
  }
  return s;
}

/**
 * Entradas de controle do próprio eszip (`---EDGE-RUNTIME-METADATA---` e
 * companhia) não são módulo do projeto e não têm arquivo no repo.
 */
export function ehPseudoModulo(spec) {
  return /^-{3}.*-{3}$/.test(spec);
}

/**
 * O prefixo do especificador diz COMO a função foi publicada, e os dois casos
 * existem em produção:
 *   `functions/<slug>/index.ts` — publicada pelo workflow do repo
 *      (entrypoint em /home/runner/work/...);
 *   `<slug>/index.ts`           — publicada de outro lugar, de um diretório
 *      temporário (entrypoint em /tmp/user_fn_.../source/supabase/functions/...).
 * Filtrar só o primeiro prefixo excluiria em silêncio justamente as que não
 * passaram pelo fluxo versionado — que são as que mais importam aqui.
 */
export function resolverNoRepo(spec, raiz = RAIZ) {
  for (const tentativa of [path.join('supabase', spec), path.join('supabase', 'functions', spec)]) {
    if (existsSync(path.join(raiz, tentativa))) return tentativa;
  }
  return null;
}

/**
 * Módulo do projeto, em qualquer dos dois prefixos.
 *
 * A regra afirma a FORMA do que é nosso em vez de listar esquemas a excluir:
 * uma lista de exclusão sempre deixa um passar. A primeira versão excluía
 * `http(s)`, `npm`, `jsr` e `node`, e entraram 26.918 entradas `vfs://N` mais
 * duas `static:` do runtime da Supabase — que viraram outros tantos falsos
 * "sem arquivo no repo". Caminho do projeto não tem esquema e termina em
 * extensão de fonte.
 */
export function ehModuloDoProjeto(spec) {
  if (ehPseudoModulo(spec)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(spec)) return false;
  // Exigir separador descarta nome solto de pedaço de empacotador (`i.ts`, `l.ts`),
  // que aparece nos BYTES do pacote mas nunca como entrada declarada do header.
  // Medido nos 98 pacotes: dos 169 especificadores aceitos, 166 são `functions/...`,
  // 3 são `<slug>/...` e nenhum é nome solto.
  if (!spec.includes('/')) return false;
  return /\.(ts|tsx|js|mjs|jsx)$/.test(spec);
}

/**
 * Literais numéricos, que também atravessam a transpilação. Fecham metade da
 * lacuna que os literais de texto deixam: um limite trocado a mão (`5` -> `500`)
 * não cria símbolo novo nem cadeia nova e passaria invisível.
 *
 * ASSIMETRIA DELIBERADA: ao contrário do literal de texto, o número NÃO é
 * procurado no repo inteiro, só no mesmo módulo. Número se repete por
 * coincidência — `503` aparece em `external-db-inspect:50`,
 * `process-scheduled-reports:143`, `trends-insights:76` e `sicoob-seed:129`,
 * sem nenhuma relação entre eles. Procurar no repo inteiro silenciaria achado
 * real: foi o `503` do `health-check`, que ninguém devolve nessa função nem em
 * `system-healthcheck` e que levantou a única pergunta do lote que o código não
 * responde (monitor externo de uptime que dependa de 503 deixa de ver
 * degradação). O preço é um falso positivo conhecido: valor que saiu de inline
 * para constante nomeada em outro módulo, como o `.limit(100)` que virou
 * `ROW_LIMIT` em `_shared/scheduled-report-data.ts:19`. Um falso positivo barato
 * vale mais que um achado escondido. Não "corrija" isto para o repo inteiro.
 * Descarta número de 1 ou 2 dígitos: índice, `0`, `1`, `-1` e afins aparecem em
 * toda parte e só gerariam ruído.
 */
export function literaisNumericos(fonte) {
  const limpo = fonte
    .replace(/`(?:\\.|[^`\\])*`/gs, '``')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  const s = new Set();
  for (const m of limpo.matchAll(/\b(\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)\b/gi)) {
    const bruto = m[1].replace(/_/g, '');
    if (bruto.replace(/[^\d]/g, '').length < 3) continue;
    s.add(String(Number(bruto)));
  }
  return s;
}

/** Junta todo o fonte de `supabase/functions`, para saber se um literal só mudou de arquivo. */
export function lerFonteInteiro(dir = DIR_FUNCOES) {
  let txt = '';
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) txt += lerFonteInteiro(p);
    else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) txt += `${readFileSync(p, 'utf8')}\n`;
  }
  return txt;
}

/**
 * Lista separada por vírgula (colunas de um SELECT, cabeçalhos de CORS) é
 * CONJUNTO, não cadeia: se o repo declara os mesmos itens e mais alguns, a
 * cadeia difere mas nada se perde — publicar amplia.
 * Resolve sozinha dois casos reais: a lista de colunas do `visual-search`
 * (11 de produção contidas nas 12 do repo) e o `Access-Control-Allow-Headers`
 * do `admin-audit-hook` (produção é subconjunto do repo).
 */
export function ehSubconjuntoDeListaDoRepo(valor, literaisDoRepo) {
  if (!valor.includes(',')) return false;
  const itens = valor.split(',').map((x) => x.trim()).filter(Boolean);
  if (itens.length < 2) return false;
  for (const doRepo of literaisDoRepo) {
    if (!doRepo.includes(',')) continue;
    const conjunto = new Set(doRepo.split(',').map((x) => x.trim()).filter(Boolean));
    if (itens.every((i) => conjunto.has(i))) return true;
  }
  return false;
}

/**
 * Compara um módulo publicado com o mesmo caminho no repo.
 * `fonteInteiro` serve de segunda chance: literal que existe em OUTRO arquivo
 * do repo mudou de lugar num refactor e não é comportamento sem fonte.
 */
export function compararModulo({ spec, publicado, repo, fonteInteiro = '', literaisGlobais = null }) {
  const sp = simbolosDeExecucao(publicado);
  const sr = simbolosDeExecucao(repo);
  const lp = literaisEntreAspas(publicado);
  const lr = literaisEntreAspas(repo);
  // O superconjunto pode estar em OUTRO arquivo: a lista de cabeçalhos do
  // `admin-audit-hook` é subconjunto da declarada em `_shared/cors.ts`. Por isso
  // a regra consulta os literais do repo inteiro, não só os do mesmo módulo.
  const poolDeListas = literaisGlobais ? new Set([...lr, ...literaisGlobais]) : lr;
  const orfaos = [...lp].filter((v) =>
    !lr.has(v) && !fonteInteiro.includes(v) && !ehSubconjuntoDeListaDoRepo(v, poolDeListas));
  const np = literaisNumericos(publicado);
  const nr = literaisNumericos(repo);
  return {
    spec,
    simbolosSoNoPublicado: [...sp].filter((x) => !sr.has(x)),
    simbolosSoNoRepo: [...sr].filter((x) => !sp.has(x)),
    valoresOrfaos: orfaos,
    numerosOrfaos: [...np].filter((n) => !nr.has(n)),
  };
}

/**
 * `a-classificar` NÃO quer dizer "publicar apagaria": quer dizer que há valor
 * vivo que o repo não tem na mesma forma, e isso tem pelo menos seis causas,
 * cinco delas benignas — superconjunto, renomeação, cadeia que virou tipo,
 * mensagem reescrita, capacidade movida para outro slug, e valor que o banco já
 * recusa. Medido em 02/12/2026: dos 8 casos que este script apontou, **8 eram
 * benignos e nenhuma capacidade se perdia**. Só abrir o valor separa, e isso
 * esta comparação não faz. `repo-a-frente` é o estado normal de quem está fora
 * da allowlist — publicar aplica o que já foi mesclado.
 */
export function classificarDivergencia(d) {
  if (d.valoresOrfaos.length > 0 || (d.numerosOrfaos?.length ?? 0) > 0) return 'a-classificar';
  if (d.simbolosSoNoPublicado.length > 0) return 'simbolo-so-em-producao';
  if (d.simbolosSoNoRepo.length > 0) return 'repo-a-frente';
  return 'equivalente';
}

/**
 * Baixa um corpo publicado. Usa `curl` de propósito: o `fetch` do Node ignora
 * `HTTPS_PROXY` a menos que `NODE_USE_ENV_PROXY=1` esteja ligado, e em ambiente
 * com proxy isso falha com um `fetch failed` que não diz a causa. `curl` já honra
 * proxy e CA do ambiente.
 *
 * A Management API recusa sem bearer token: as duas chamadas abaixo devolvem 401 e o
 * `--fail` do curl transforma isso em exceção. Sem o header, TODA função cai em
 * `nao-colhida` e o resumo ainda anunciava "nenhuma função foi editada", ou seja,
 * afirmava sobre um corpo que nunca foi lido. Por isso a credencial é exigida antes
 * de qualquer chamada, e falha fechado com mensagem que diz o que fazer.
 */
function tokenDeAcesso() {
  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error(
      'SUPABASE_ACCESS_TOKEN nao definido: sem ele a Management API devolve 401 e nenhuma funcao e lida. '
        + 'Crie um token de acesso em https://supabase.com/dashboard/account/tokens e exporte antes de rodar.',
    );
  }
  return token;
}

function curl(argumentos, opcoes) {
  return execFileSync('curl', ['-sS', '--fail', '-H', `Authorization: Bearer ${tokenDeAcesso()}`, ...argumentos], opcoes);
}

function baixarCorpo(slug, destino, projeto) {
  curl(['-o', destino,
    `https://api.supabase.com/v1/projects/${projeto}/functions/${slug}/body`], { timeout: 120000 });
  return readFileSync(destino);
}

function listarPublicadas(projeto) {
  const txt = curl([
    `https://api.supabase.com/v1/projects/${projeto}/functions`], { encoding: 'utf8', timeout: 120000 });
  return JSON.parse(txt).filter((f) => f.status === 'ACTIVE').map((f) => f.slug).sort();
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function auditar({ projeto = PROJETO_OFICIAL, slugs = null, aoVivo = console.log } = {}) {
  const alvos = slugs ?? listarPublicadas(projeto);
  const fonteInteiro = lerFonteInteiro();
  const literaisGlobais = literaisEntreAspas(fonteInteiro);
  const tmp = mkdtempSync(path.join(tmpdir(), 'edge-publicado-'));
  const destino = path.join(tmp, 'corpo.bin');
  const relatorio = [];
  try {
    for (const [i, slug] of alvos.entries()) {
      let buf = null;
      let erro = null;
      // As falhas chegam em rajada (limite de taxa da Management API), não por função:
      // espaçar e retentar resolve, desistir cedo mentiria sobre a cobertura.
      for (let tentativa = 1; tentativa <= 4 && !buf; tentativa++) {
        try {
          buf = baixarCorpo(slug, destino, projeto);
        } catch (e) {
          erro = String(e.message || e).slice(0, 160);
          if (tentativa < 4) await espera(3000 * tentativa);
        }
      }
      if (!buf) { relatorio.push({ slug, estado: 'nao-colhida', detalhe: erro }); continue; }

      const modulos = lerEszip(buf).filter((m) => m.fonte && ehModuloDoProjeto(m.spec));
      for (const m of modulos) {
        const noRepo = resolverNoRepo(m.spec);
        if (!noRepo) {
          relatorio.push({ slug, spec: m.spec, estado: 'ausente-no-repo' });
          continue;
        }
        const d = compararModulo({
          spec: m.spec,
          publicado: m.fonte.toString('utf8'),
          repo: readFileSync(path.join(RAIZ, noRepo), 'utf8'),
          fonteInteiro,
          literaisGlobais,
        });
        relatorio.push({ slug, ...d, estado: classificarDivergencia(d) });
      }
      aoVivo(`[${i + 1}/${alvos.length}] ${slug}: ${modulos.length} módulos`);
      await espera(400);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return relatorio;
}

function principal() {
  const args = process.argv.slice(2);
  const iSlug = args.indexOf('--slug');
  const iJson = args.indexOf('--json');
  const slugs = iSlug >= 0 ? [args[iSlug + 1]] : null;

  auditar({ slugs }).then((relatorio) => {
    const semFonte = relatorio.filter((r) => r.estado === 'a-classificar');
    const semArquivo = relatorio.filter((r) => r.estado === 'ausente-no-repo');
    const naoColhidas = relatorio.filter((r) => r.estado === 'nao-colhida');

    console.log(`\nmódulos comparados: ${relatorio.length}`);
    console.log(`módulo publicado sem arquivo no repo: ${semArquivo.length}`);
    console.log(`não colhidas: ${naoColhidas.length}${naoColhidas.length ? ` (${naoColhidas.map((r) => r.slug).join(', ')})` : ''}`);
    console.log(`\ncaso a classificar (valor vivo que o repo não tem na mesma forma): ${semFonte.length}`);
    console.log('  isto NÃO é "publicar apagaria" — abra o valor antes de concluir; em 02/12/2026 os 8 casos eram benignos');
    for (const r of semFonte) {
      console.log(`  ${r.slug} — ${r.spec}`);
      for (const v of r.valoresOrfaos.slice(0, 6)) console.log(`    + ${JSON.stringify(v.slice(0, 100))}`);
    }
    if (iJson >= 0) {
      writeFileSync(args[iJson + 1], `${JSON.stringify(relatorio, null, 2)}\n`);
      console.log(`\nrelatório gravado em ${args[iJson + 1]}`);
    }
    // O script é diagnóstico, não catraca: `ausente-no-repo` e `vivo-sem-fonte` pedem
    // decisão humana (o dono), e sair diferente de zero transformaria isso em bloqueio
    // de CI sem que ninguém tenha decidido que deve bloquear.
    console.log(`\nleitura: ${naoColhidas.length > 0
      ? `INCOMPLETA — ${naoColhidas.length} funcao(oes) nao foram lidas; nada se conclui sobre elas`
      : semFonte.length === 0 && semArquivo.length === 0
        ? 'nenhuma função foi editada fora do fluxo versionado — publicar aplica o que já foi mesclado'
        : 'há caso a abrir e classificar antes de ampliar a allowlist'}`);
  }).catch((e) => {
    console.error(`::error title=Auditoria de fonte publicado falhou::${e.message}`);
    process.exitCode = 1;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(DIR_FUNCOES)) {
    console.error(`::error::não encontrei ${DIR_FUNCOES}`);
    process.exitCode = 1;
  } else if (!statSync(DIR_FUNCOES).isDirectory()) {
    console.error(`::error::${DIR_FUNCOES} não é diretório`);
    process.exitCode = 1;
  } else {
    principal();
  }
}
