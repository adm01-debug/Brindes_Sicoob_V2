/**
 * PLA-T074 — política da coleta de órfãos do Storage documental.
 *
 * A ingestão (`sicoob-document-ingest`) apaga o objeto na própria tentativa.
 * Quando a remoção falha — ou quando o registro no banco ficou `unknown` e os
 * objetos foram preservados de propósito para reconciliação — ou quando o
 * processo cai no meio do upload, o arquivo fica no bucket sem ninguém para
 * recolhê-lo. Esta é a rotina agendada que fecha esse ciclo.
 *
 * Regra de ouro: só sai do bucket o que ninguém referencia. Objeto citado por
 * qualquer tabela é documento vivo — mesmo que tenha anos — e a retenção de
 * documentos fiscais/de entrega é decisão de negócio (SIC-101), não desta rotina.
 */

export const QUARANTINE_BUCKET = 'sicoob-document-quarantine';
export const FINAL_BUCKET = 'sicoob-order-documents';

/** Objeto mais novo que isto não é órfão: o upload pode estar em voo agora. */
export const IDADE_MINIMA_MS = 6 * 60 * 60 * 1000;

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

export type MotivoRemocao = 'referencia_ausente' | 'pedido_inexistente';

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

const PASTAS_FINAIS = new Set(['artwork', 'invoices', 'delivery']);
const FINALIDADES_DE_QUARENTENA = new Set([
  'artwork',
  'artwork_pdf',
  'invoice_pdf',
  'invoice_xml',
  'delivery_proof',
]);
const EXTENSOES = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extensaoValida(arquivo: string): boolean {
  const ponto = arquivo.lastIndexOf('.');
  if (ponto <= 0) return false;
  return EXTENSOES.has(arquivo.slice(ponto + 1).toLowerCase());
}

/**
 * Layout escrito por `sicoob-document-ingest` (index.ts:134-136):
 *   quarentena: `<userId>/<orderId>/<finalidade>/<documentId>.<ext>` (4 segmentos)
 *   final:      `<orderId>/<pasta>/<documentId>.<ext>`             (3 segmentos)
 * Caminho fora deste molde não é apagado: pode ser de uma versão futura do
 * upload e a coleta não pode adivinhar.
 */
export function interpretarCaminho(name: string):
  | { tipo: 'quarentena'; usuario: string; pedido: string; finalidade: string }
  | { tipo: 'final'; pedido: string; pasta: string }
  | null {
  const partes = name.split('/');
  if (partes.some((parte) => parte.length === 0)) return null;

  if (partes.length === 4) {
    const [usuario, pedido, finalidade, arquivo] = partes;
    if (!UUID.test(usuario) || !UUID.test(pedido)) return null;
    if (!FINALIDADES_DE_QUARENTENA.has(finalidade)) return null;
    if (!extensaoValida(arquivo)) return null;
    return { tipo: 'quarentena', usuario, pedido, finalidade };
  }

  if (partes.length === 3) {
    const [pedido, pasta, arquivo] = partes;
    if (!UUID.test(pedido) || !PASTAS_FINAIS.has(pasta)) return null;
    if (!extensaoValida(arquivo)) return null;
    return { tipo: 'final', pedido, pasta };
  }

  return null;
}

export function decidirColeta(
  bucket: string,
  objetos: ObjetoStorage[],
  referencias: Referencias,
  agora: Date,
): DecisaoObjeto[] {
  if (bucket !== QUARANTINE_BUCKET && bucket !== FINAL_BUCKET) return [];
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
