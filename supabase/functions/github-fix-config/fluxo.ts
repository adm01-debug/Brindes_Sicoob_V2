// Orquestra as chamadas à API do GitHub. Recebe fetch/token/repo por parâmetro
// (sem Deno nem segredo aqui) para o Vitest exercitar o fluxo com fetch simulado.
// Regra de ouro: NUNCA escreve na branch padrão; a correção vai sempre para uma
// branch nova `claude/fix-config-*` e termina em PR.

import {
  ARQUIVOS_CONFERIDOS,
  avaliarArquivo,
  classificarStatusGitHub,
  corpoDaPr,
  nomeBranchCorrecao,
  type ResultadoArquivo,
} from './verificacoes.ts';

export class ErroGitHub extends Error {
  constructor(
    readonly codigo: string,
    readonly http: number,
    mensagem: string,
    readonly statusGitHub: number | null = null,
  ) {
    super(mensagem);
  }
}

export interface ContextoGitHub {
  fetchFn: typeof fetch;
  token: string;
  repo: string;
}

export interface ArquivoConferido extends ResultadoArquivo {
  sha?: string;
}

export interface ResultadoConferencia {
  repo: string;
  branch_padrao: string;
  arquivos: ArquivoConferido[];
}

export interface ResultadoPr {
  repo: string;
  branch: string;
  pr_url: string;
  pr_numero: number;
  arquivos: string[];
}

function decodificarBase64(base64: string): string {
  const binario = atob((base64 || '').replace(/\s/g, ''));
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function codificarBase64(texto: string): string {
  let binario = '';
  for (const b of new TextEncoder().encode(texto)) binario += String.fromCharCode(b);
  return btoa(binario);
}

async function chamar(ctx: ContextoGitHub, caminho: string, init: RequestInit = {}): Promise<unknown> {
  let resposta: Response;
  try {
    resposta = await ctx.fetchFn(`https://api.github.com/repos/${ctx.repo}${caminho}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${ctx.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'brindes-sicoob-github-fix-config',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ErroGitHub('github_indisponivel', 502, 'Sem resposta do GitHub (erro de rede).');
  }
  if (!resposta.ok) {
    const erro = classificarStatusGitHub(resposta.status);
    throw new ErroGitHub(erro.codigo, erro.http, erro.mensagem, resposta.status);
  }
  return resposta.json();
}

export async function conferir(ctx: ContextoGitHub): Promise<ResultadoConferencia> {
  const repoInfo = (await chamar(ctx, '')) as { default_branch?: string };
  const branchPadrao = repoInfo.default_branch;
  if (!branchPadrao) throw new ErroGitHub('github_indisponivel', 502, 'O GitHub não informou a branch padrão.');

  const arquivos: ArquivoConferido[] = [];
  for (const arquivo of ARQUIVOS_CONFERIDOS) {
    try {
      const dado = (await chamar(
        ctx,
        `/contents/${arquivo}?ref=${encodeURIComponent(branchPadrao)}`,
      )) as { sha?: string; content?: string };
      if (!dado.sha || typeof dado.content !== 'string') {
        arquivos.push({ arquivo, status: 'erro', problemas: ['Resposta inesperada do GitHub'] });
        continue;
      }
      arquivos.push({ ...avaliarArquivo(arquivo, decodificarBase64(dado.content)), sha: dado.sha });
    } catch (erro) {
      // Só "arquivo não existe" vira linha de erro; 401/403/rede derrubam a conferência inteira.
      if (erro instanceof ErroGitHub && erro.statusGitHub === 404) {
        arquivos.push({ arquivo, status: 'erro', problemas: ['Arquivo não encontrado na branch padrão'] });
      } else {
        throw erro;
      }
    }
  }
  return { repo: ctx.repo, branch_padrao: branchPadrao, arquivos };
}

/**
 * `antesDeCriarBranch` roda depois da conferência e logo antes de a branch ser criada
 * (a edge grava a tentativa na auditoria ali: o teto de 1 PR/5 min conta tentativas,
 * não só sucessos). Se lançar, nada foi escrito no GitHub.
 */
export async function abrirPr(
  ctx: ContextoGitHub,
  agora: Date,
  antesDeCriarBranch?: () => Promise<void>,
): Promise<ResultadoPr> {
  const conferencia = await conferir(ctx);
  const corrigir = conferencia.arquivos.filter((a) => a.status === 'divergente' && a.novoConteudo && a.sha);
  if (corrigir.length === 0) {
    throw new ErroGitHub('sem_divergencia', 409, 'Nada a corrigir: nenhum arquivo divergente que possa ser ajustado automaticamente.');
  }

  const base = conferencia.branch_padrao;
  const ref = (await chamar(ctx, `/git/ref/heads/${encodeURIComponent(base)}`)) as { object?: { sha?: string } };
  const shaBase = ref.object?.sha;
  if (!shaBase) throw new ErroGitHub('github_indisponivel', 502, 'Não foi possível ler a branch padrão.');

  await antesDeCriarBranch?.();

  let branch = nomeBranchCorrecao(agora);
  const criar = (nome: string) =>
    chamar(ctx, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${nome}`, sha: shaBase }) });
  try {
    await criar(branch);
  } catch (erro) {
    // Branch do mesmo minuto já existe: tenta uma vez com os segundos no nome.
    if (erro instanceof ErroGitHub && erro.statusGitHub === 422) {
      branch = nomeBranchCorrecao(agora, `-${String(agora.getUTCSeconds()).padStart(2, '0')}`);
      await criar(branch);
    } else {
      throw erro;
    }
  }

  // Depois que a branch existe, qualquer falha (PUT de arquivo, criação da PR) apaga a
  // branch para não deixar claude/fix-config-* órfã. Melhor esforço: o erro original vence.
  let pr: { html_url?: string; number?: number };
  try {
    for (const a of corrigir) {
      await chamar(ctx, `/contents/${a.arquivo}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: `fix(config): ajusta ${a.arquivo}`,
          content: codificarBase64(a.novoConteudo as string),
          sha: a.sha,
          branch,
        }),
      });
    }

    pr = (await chamar(ctx, '/pulls', {
      method: 'POST',
      body: JSON.stringify({
        title: 'fix(config): corrige arquivos de configuração do repositório',
        head: branch,
        base,
        body: corpoDaPr(corrigir),
      }),
    })) as { html_url?: string; number?: number };
  } catch (erro) {
    await chamar(ctx, `/git/refs/heads/${branch}`, { method: 'DELETE' }).catch(() => undefined);
    throw erro;
  }
  if (!pr.html_url || typeof pr.number !== 'number') {
    throw new ErroGitHub('github_indisponivel', 502, `Branch ${branch} criada, mas o GitHub não devolveu a PR.`);
  }
  return {
    repo: ctx.repo,
    branch,
    pr_url: pr.html_url,
    pr_numero: pr.number,
    arquivos: corrigir.map((a) => a.arquivo),
  };
}

/** Resposta de `check` sem conteúdo dos arquivos nem sha: só o que a tela mostra. */
export function resumirConferencia(c: ResultadoConferencia) {
  return {
    repo: c.repo,
    branch_padrao: c.branch_padrao,
    arquivos: c.arquivos.map(({ arquivo, status, problemas }) => ({ arquivo, status, problemas })),
  };
}
