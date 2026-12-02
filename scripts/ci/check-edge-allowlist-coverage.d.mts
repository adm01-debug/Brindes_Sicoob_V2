export interface FuroDePublicacao {
  totalDeFuncoes: number;
  naAllowlist: number;
  invocadas: number;
  /** Invocadas pelo front (`src/`) e fora da allowlist: correção que não chega ao ar. */
  furo: string[];
  /** Invocadas só pelo E2E: auxiliares de QA, que NÃO devem ser publicadas. */
  apenasE2E: string[];
}

export declare const CAMINHO_BASELINE: string;
export declare function listarFuncoes(raiz?: string): string[];
export declare function detectarInvocadas(funcoes: string[], texto: string): string[];
export declare function medirFuro(raiz?: string): Promise<FuroDePublicacao>;
export declare function lerBaseline(raiz?: string): string[] | null;
export declare function comparar(
  furo: string[],
  baseline: string[] | null,
): { novas: string[]; resolvidas: string[]; problema: string | null };
