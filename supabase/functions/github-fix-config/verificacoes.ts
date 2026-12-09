// Regras puras do github-fix-config: sem rede, sem Deno e sem segredo, para o
// Vitest importar direto. A edge só decide QUANDO ler/escrever no GitHub; o QUE
// está certo ou errado nos arquivos de configuração mora aqui.

export const ARQUIVOS_CONFERIDOS = ['tsconfig.node.json', 'package.json'] as const;
export type ArquivoConferido = (typeof ARQUIVOS_CONFERIDOS)[number];

export const SCRIPT_BUILD_DEV = 'vite build --mode development';
export const INTERVALO_MINIMO_PR_MS = 5 * 60 * 1000;

export interface ResultadoArquivo {
  arquivo: ArquivoConferido;
  status: 'em_dia' | 'divergente' | 'erro';
  problemas: string[];
  /** Conteúdo corrigido; ausente quando em dia ou quando o arquivo não pôde ser lido. */
  novoConteudo?: string;
}

/** tsconfig aceita comentários; JSON.parse não. Respeita aspas ao remover. */
export function removerComentariosJson(texto: string): string {
  let saida = '';
  let i = 0;
  let emTexto = false;
  while (i < texto.length) {
    const c = texto[i] as string;
    const prox = texto[i + 1];
    if (emTexto) {
      saida += c;
      if (c === '\\' && prox !== undefined) {
        saida += prox;
        i += 2;
        continue;
      }
      if (c === '"') emTexto = false;
      i += 1;
    } else if (c === '"') {
      emTexto = true;
      saida += c;
      i += 1;
    } else if (c === '/' && prox === '/') {
      while (i < texto.length && texto[i] !== '\n') i += 1;
    } else if (c === '/' && prox === '*') {
      i += 2;
      while (i < texto.length && !(texto[i] === '*' && texto[i + 1] === '/')) i += 1;
      i += 2;
    } else {
      saida += c;
      i += 1;
    }
  }
  return saida;
}

function serializar(objeto: unknown, original: string): string {
  return JSON.stringify(objeto, null, 2) + (original.endsWith('\n') ? '\n' : '');
}

function lerObjeto(texto: string, comentarios: boolean): Record<string, unknown> | null {
  try {
    const bruto = comentarios ? removerComentariosJson(texto) : texto;
    const dado: unknown = JSON.parse(bruto);
    return dado && typeof dado === 'object' && !Array.isArray(dado)
      ? (dado as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * tsconfig.node.json precisa de strict, moduleResolution "bundler" e vite.config.ts
 * no include. NÃO impõe noEmit nem types: o conserto original removia os dois e
 * quebrava o typecheck:node do repositório.
 */
export function avaliarTsconfigNode(texto: string): ResultadoArquivo {
  const arquivo = 'tsconfig.node.json' as const;
  const raiz = lerObjeto(texto, true);
  if (!raiz) return { arquivo, status: 'erro', problemas: ['JSON inválido ou vazio'] };

  const problemas: string[] = [];
  const opcoes =
    raiz.compilerOptions && typeof raiz.compilerOptions === 'object'
      ? { ...(raiz.compilerOptions as Record<string, unknown>) }
      : {};

  if (opcoes.strict !== true) {
    problemas.push('compilerOptions.strict deve ser true');
    opcoes.strict = true;
  }
  if (String(opcoes.moduleResolution ?? '').toLowerCase() !== 'bundler') {
    problemas.push('compilerOptions.moduleResolution deve ser "bundler"');
    opcoes.moduleResolution = 'bundler';
  }
  const include = Array.isArray(raiz.include) ? [...(raiz.include as unknown[])] : [];
  if (!include.includes('vite.config.ts')) {
    problemas.push('include deve conter "vite.config.ts"');
    include.push('vite.config.ts');
  }

  if (problemas.length === 0) return { arquivo, status: 'em_dia', problemas };
  return {
    arquivo,
    status: 'divergente',
    problemas,
    novoConteudo: serializar({ ...raiz, compilerOptions: opcoes, include }, texto),
  };
}

/** package.json precisa do script build:dev (o build do Lovable/Vercel em modo dev o chama). */
export function avaliarPackageJson(texto: string): ResultadoArquivo {
  const arquivo = 'package.json' as const;
  const raiz = lerObjeto(texto, false);
  if (!raiz) return { arquivo, status: 'erro', problemas: ['JSON inválido ou vazio'] };

  const scripts =
    raiz.scripts && typeof raiz.scripts === 'object'
      ? { ...(raiz.scripts as Record<string, unknown>) }
      : {};
  const atual = scripts['build:dev'];
  if (typeof atual === 'string' && atual.trim() !== '') {
    return { arquivo, status: 'em_dia', problemas: [] };
  }
  scripts['build:dev'] = SCRIPT_BUILD_DEV;
  return {
    arquivo,
    status: 'divergente',
    problemas: ['scripts.build:dev ausente'],
    novoConteudo: serializar({ ...raiz, scripts }, texto),
  };
}

export function avaliarArquivo(arquivo: ArquivoConferido, texto: string): ResultadoArquivo {
  return arquivo === 'tsconfig.node.json' ? avaliarTsconfigNode(texto) : avaliarPackageJson(texto);
}

const REPO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export function repoValido(repo: string): boolean {
  return REPO_VALIDO.test(repo) && !repo.includes('..');
}

/** claude/fix-config-AAMMDD-HHMM (UTC), padrão de branch do AGENTS.md. */
export function nomeBranchCorrecao(agora: Date, sufixo = ''): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const aamdd = `${p(agora.getUTCFullYear() % 100)}${p(agora.getUTCMonth() + 1)}${p(agora.getUTCDate())}`;
  const hhmm = `${p(agora.getUTCHours())}${p(agora.getUTCMinutes())}`;
  return `claude/fix-config-${aamdd}-${hhmm}${sufixo}`;
}

export interface ErroClassificado {
  codigo: string;
  http: number;
  mensagem: string;
}

/** Códigos estáveis no lugar do `internal_error` genérico (RELATORIO_CI.md:917). */
export function classificarStatusGitHub(status: number): ErroClassificado {
  if (status === 401) {
    return { codigo: 'github_token_invalido', http: 502, mensagem: 'O GitHub recusou o token (401). Gere outro em /admin/conexoes.' };
  }
  if (status === 403 || status === 429) {
    return { codigo: 'github_sem_permissao', http: 502, mensagem: 'O GitHub negou a operação (403). O token precisa de Contents e Pull requests com escrita, ou o limite de requisições foi atingido.' };
  }
  if (status === 404) {
    return { codigo: 'github_nao_encontrado', http: 502, mensagem: 'Repositório, branch ou arquivo não encontrado (ou token sem acesso).' };
  }
  if (status === 409 || status === 422) {
    return { codigo: 'github_conflito', http: 502, mensagem: 'O GitHub rejeitou a alteração (conflito ou validação).' };
  }
  return { codigo: 'github_indisponivel', http: 502, mensagem: `Falha ao falar com o GitHub (HTTP ${status}).` };
}

export function podeAbrirNovaPr(ultimaEm: string | null, agora: number): boolean {
  if (!ultimaEm) return true;
  const t = Date.parse(ultimaEm);
  return Number.isNaN(t) || agora - t >= INTERVALO_MINIMO_PR_MS;
}

export function corpoDaPr(arquivos: ResultadoArquivo[]): string {
  const linhas = arquivos
    .filter((a) => a.novoConteudo)
    .map((a) => `- \`${a.arquivo}\`: ${a.problemas.join('; ')}`);
  return [
    'Correção de configuração aberta pela ferramenta dev em /admin/conexoes.',
    '',
    ...linhas,
    '',
    'Só altera os campos listados; tsconfig.node.json é reserializado em JSON simples (comentários do arquivo não são preservados).',
  ].join('\n');
}
