/**
 * EDG-50: regras puras das ferramentas de código-fonte (GitHub).
 *
 * A tela `McpTab` e o `secretImpactMap` anunciam `list_repo_files`,
 * `read_repo_file` e `write_repo_file` desde antes de elas existirem. Elas
 * tocam o repositório de produção, então o que decide se uma escrita pode
 * acontecer mora aqui, testável, e não dentro do handler HTTP.
 */

/** Teto de bytes de um arquivo lido — acima disso a resposta estoura contexto. */
export const TAMANHO_MAXIMO_LEITURA = 200_000;

/** Branches em que a ferramenta NUNCA escreve, mesmo com escopo code:write. */
export const BRANCHES_PROTEGIDAS = ["main", "master"] as const;

export type CaminhoResultado =
  | { ok: true; caminho: string }
  | { ok: false; motivo: string };

/**
 * Normaliza e valida um caminho do repositório.
 *
 * Recusa travessia (`..`), caminho absoluto, barra invertida e nome de arquivo
 * vazio. Sem isso, `../../.env` viraria leitura de qualquer secret do repo.
 */
export function validarCaminho(bruto: unknown): CaminhoResultado {
  const original = String(bruto ?? "").trim();
  if (original.length === 0) return { ok: false, motivo: "Informe o caminho do arquivo." };
  if (original.startsWith("/")) return { ok: false, motivo: "Use caminho relativo à raiz do repositório." };
  if (original.includes("\\")) return { ok: false, motivo: "Use barra (/) como separador de pasta." };

  const partes = original.split("/").filter((p) => p.length > 0);
  if (partes.length === 0) return { ok: false, motivo: "Caminho vazio." };
  if (partes.some((p) => p === "." || p === "..")) {
    return { ok: false, motivo: "O caminho não pode conter '..' nem '.'." };
  }
  return { ok: true, caminho: partes.join("/") };
}

/** Recusa escrita direta em branch protegida: commit vai para branch própria. */
export function branchAceitaEscrita(bruto: unknown, padrao: string): { ok: true; branch: string } | { ok: false; motivo: string } {
  const branch = String(bruto ?? "").trim() || padrao;
  if (!branch) return { ok: false, motivo: "Informe a branch alvo." };
  // `refs/heads/main` e `MAIN` são a mesma branch protegida.
  const limpa = branch.replace(/^refs\/heads\//, "").toLowerCase();
  if ((BRANCHES_PROTEGIDAS as readonly string[]).includes(limpa)) {
    return { ok: false, motivo: `A branch "${branch}" é protegida: crie uma branch de trabalho e abra PR.` };
  }
  return { ok: true, branch };
}

/** `owner/repo` a partir do segredo `GITHUB_REPO`. */
export function validarRepositorio(bruto: unknown): { ok: true; repositorio: string } | { ok: false; motivo: string } {
  const repo = String(bruto ?? "").trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: false, motivo: "GITHUB_REPO deve estar no formato owner/repo." };
  }
  return { ok: true, repositorio: repo };
}

/** Recusa leitura de arquivo grande antes de baixar todo o conteúdo. */
export function leituraPermitida(tamanhoBytes: unknown): boolean {
  const n = Number(tamanhoBytes);
  return Number.isFinite(n) && n >= 0 && n <= TAMANHO_MAXIMO_LEITURA;
}

/** Conteúdo do arquivo vem em base64 do GitHub. */
export function decodificarConteudo(base64: unknown): string {
  const bruto = String(base64 ?? "").replace(/\s/g, "");
  if (bruto.length === 0) return "";
  return new TextDecoder().decode(
    Uint8Array.from(atob(bruto), (c) => c.charCodeAt(0)),
  );
}

export function codificarConteudo(texto: unknown): string {
  const bytes = new TextEncoder().encode(String(texto ?? ""));
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}

/** Lista devolvida por `GET /contents` fica em formato estável. */
export interface EntradaRepositorio {
  name?: string;
  path?: string;
  type?: string;
  size?: number;
  sha?: string;
}

export function resumirEntradas(entradas: EntradaRepositorio[]) {
  return entradas
    .map((e) => ({
      caminho: e.path ?? e.name ?? "",
      tipo: e.type ?? "file",
      tamanho: Number(e.size ?? 0),
      sha: e.sha ?? null,
    }))
    .sort((a, b) => {
      if (a.tipo !== b.tipo) return a.tipo === "dir" ? -1 : 1;
      return a.caminho.localeCompare(b.caminho);
    });
}
