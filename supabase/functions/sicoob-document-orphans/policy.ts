/**
 * PLA-T074 — política da coleta de órfãos do Storage documental.
 *
 * A ingestão (`sicoob-document-ingest`) apaga o objeto na própria tentativa.
 * Quando a remoção falha — ou quando o registro no banco ficou `unknown` e os
 * objetos foram preservados de propósito para reconciliação — o arquivo fica
 * no bucket sem ninguém para recolhê-lo. Esta é a rotina agendada que fecha
 * esse ciclo, e estas são as regras que ela não pode violar.
 */

export const QUARANTINE_BUCKET = 'sicoob-document-quarantine';
export const FINAL_BUCKET = 'sicoob-order-documents';

/** Objeto mais novo que isto não é órfão: a tentativa de upload pode estar em voo. */
export const IDADE_MINIMA_MS = 6 * 60 * 60 * 1000;

/**
 * Quarentena é curta por desenho: o fluxo bem-sucedido a apaga em segundos.
 * Documento final é registro fiscal/de entrega e fica guardado.
 */
export const RETENCAO_POR_BUCKET: Record<string, number> = {
  [QUARANTINE_BUCKET]: 2 * 24 * 60 * 60 * 1000,
  [FINAL_BUCKET]: 365 * 24 * 60 * 60 * 1000,
};

export interface ObjetoStorage {
  name: string;
  updated_at: string | null;
  created_at: string | null;
}

export interface Referencias {
  /** Caminhos citados por qualquer tabela que aponta para os buckets. */
  caminhos: Set<string>;
  /** Pedidos que existem em `sicoob_orders`. */
  pedidos: Set<string>;
}

export type MotivoRemocao = 'referencia_ausente' | 'pedido_inexistente' | 'retencao_expirada';

export interface DecisaoObjeto {
  name: string;
  remover: boolean;
  motivo?: MotivoRemocao;
  idadeHoras: number;
}

export interface ResultadoVarredura {
  removidos: string[];
  preservados: string[];
  /** Objetos cujo caminho não segue o layout conhecido: nunca apagados, só reportados. */
  foraDoLayout: string[];
  /** Lotes em que o Storage recusou a remoção. O próximo ciclo tenta de novo. */
  falhas: Array<{ lote: string; erro: string }>;
}

export function interpretarCaminho(name: string):
  | { tipo: 'quarentena'; usuario: string; pedido: string; finalidade: string }
  | { tipo: 'final'; pedido: string; pasta: string }
  | null {
  const partes = name.split('/');
  if (partes.length !== 4) return null;
  if (partes.every((parte) => parte.length > 0) === false) return null;
  if (partes[2] === 'artwork' || partes[2] === 'artwork_pdf'
    || partes[2] === 'invoice_pdf' || partes[2] === 'invoice_xml'
    || partes[2] === 'delivery_proof') {
    const [usuario, pedido, finalidade] = partes;
    return { tipo: 'quarentena', usuario, pedido, finalidade };
  }
  const [pedido, pasta] = partes;
  return { tipo: 'final', pedido, pasta };
}

export function decidirColeta(
  bucket: string,
  objetos: ObjetoStorage[],
  referencias: Referencias,
  agora: Date,
): DecisaoObjeto[] {
  const retencao = RETENCAO_POR_BUCKET[bucket];
  if (retencao === undefined) return [];
  return objetos.map((objeto) => {
    const carimbo = Date.parse(objeto.updated_at ?? objeto.created_at ?? '');
    // Sem data confiável não há como decidir idade: preserva.
    if (Number.isNaN(carimbo)) return { name: objeto.name, remover: false, idadeHoras: -1 };
    const idadeMs = agora.getTime() - carimbo;
    const idadeHoras = Math.floor(idadeMs / 3_600_000);
    if (idadeMs < IDADE_MINIMA_MS) return { name: objeto.name, remover: false, idadeHoras };

    const caminho = interpretarCaminho(objeto.name);
    if (!caminho) return { name: objeto.name, remover: false, idadeHoras };
    if (!referencias.pedidos.has(caminho.pedido)) {
      return { name: objeto.name, remover: true, motivo: 'pedido_inexistente', idadeHoras };
    }
    if (!referencias.caminhos.has(objeto.name)) {
      return { name: objeto.name, remover: true, motivo: 'referencia_ausente', idadeHoras };
    }
    if (idadeMs >= retencao) {
      return { name: objeto.name, remover: true, motivo: 'retencao_expirada', idadeHoras };
    }
    return { name: objeto.name, remover: false, idadeHoras };
  });
}

/**
 * Executa a coleta em lotes e devolve o que foi de fato apagado. Falha no
 * Storage não interrompe os outros lotes e fica registrada em `falhas`: o
 * próximo ciclo recomeça do estado real do bucket, não do plano.
 */
export async function coletarOrfaos(
  bucket: string,
  objetos: ObjetoStorage[],
  referencias: Referencias,
  remover: (bucket: string, paths: string[]) => Promise<{ error: unknown }>,
  agora: Date = new Date(),
  tamanhoDoLote = 50,
): Promise<ResultadoVarredura> {
  const decisoes = decidirColeta(bucket, objetos, referencias, agora);
  const resultado: ResultadoVarredura = { removidos: [], preservados: [], foraDoLayout: [], falhas: [] };
  const alvos: string[] = [];
  for (const decisao of decisoes) {
    if (!interpretarCaminho(decisao.name)) {
      resultado.foraDoLayout.push(decisao.name);
      continue;
    }
    if (decisao.remover) alvos.push(decisao.name);
    else resultado.preservados.push(decisao.name);
  }
  for (let inicio = 0; inicio < alvos.length; inicio += tamanhoDoLote) {
    const lote = alvos.slice(inicio, inicio + tamanhoDoLote);
    const { error } = await remover(bucket, lote);
    if (error) {
      resultado.falhas.push({ lote: lote[0], erro: String((error as { message?: string }).message ?? error) });
      continue;
    }
    resultado.removidos.push(...lote);
  }
  return resultado;
}
