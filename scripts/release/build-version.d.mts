export interface BuildVersion {
  /** SHA completo em minúsculas, ou "desconhecido" quando nenhuma fonte o deu. */
  sha: string;
  shaCurto: string;
  ref: string;
  /** "vercel" | "github-actions" | "git-local" | "desconhecido" */
  origem: string;
  construidoEm: string;
}

export declare function resolveBuildVersion(opcoes?: { agora?: () => Date }): BuildVersion;
