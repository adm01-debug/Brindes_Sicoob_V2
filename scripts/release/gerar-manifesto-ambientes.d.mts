import type { BuildVersion } from './build-version.d.mts';

export declare const CAMINHO_MANIFESTO: string;

/** Monta o manifesto lendo as fontes versionadas. Lança se uma fonte faltar. */
export declare function montarManifesto(opcoes?: {
  agora?: () => Date;
}): Promise<Record<string, any>>;

/** Lista de divergências entre o manifesto gravado e o checkout. Vazia = confere. */
export declare function conferirManifesto(
  manifesto: unknown,
  buildAtual: Pick<BuildVersion, 'sha'> & Partial<BuildVersion>,
): string[];
