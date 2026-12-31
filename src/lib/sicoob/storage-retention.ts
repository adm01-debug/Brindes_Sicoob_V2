/**
 * SIC-101 — regra de guarda dos arquivos do Storage Sicoob.
 *
 * Dois problemas reais, invisíveis na revisão:
 *
 * 1. **Órfão** — arquivo no bucket sem linha correspondente no registro. O
 *    ingest da quarentena falha no meio e o objeto fica lá; o upload de arte
 *    apaga o objeto quando o insert falha, mas se a *função* cair entre os
 *    dois passos o arquivo fica sem dono. Custa dinheiro e ninguém sabe se
 *    pode apagar.
 * 2. **Retenção** — documento fiscal e comprovante de entrega têm guarda
 *    legal; a arte de personalização do cooperado, não. Sem data de descarte
 *    o bucket só cresce, e a LGPD exige prazo declarado.
 *
 * A regra é pura de propósito: ela decide **o que apagar**, e quem executa é
 * `scripts/sicoob/storage-gc.mjs`. Decidir é testável; apagar, não.
 */

export type BucketRetention = {
  bucket: string;
  /** Dias contados a partir de `created_at`/`scanned_at`. */
  retentionDays: number;
  /** Base legal da guarda — obrigatório declarar. */
  motivo: string;
  /** Tabela que prova a existência do arquivo. */
  registry: string;
  /** Coluna do registro que guarda o caminho no bucket. */
  pathColumn: string;
  /** Coluna de data que inicia a contagem. */
  dateColumn: string;
};

/**
 * Os prazos abaixo seguem a prática fiscal brasileira (guarda de documento
 * fiscal por 5 anos) e o que já existia no projeto. Mudar aqui muda a
 * varredura em produção: exige decisão do dono.
 */
export const SICOOB_BUCKETS: readonly BucketRetention[] = [
  {
    bucket: 'sicoob-order-documents',
    retentionDays: 5 * 365,
    motivo: 'Documento fiscal e comprovante de entrega — guarda legal de 5 anos',
    registry: 'sicoob_document_registry',
    pathColumn: 'final_path',
    dateColumn: 'scanned_at',
  },
  {
    bucket: 'sicoob-document-quarantine',
    retentionDays: 7,
    motivo: 'Quarentena de inspeção: aprovado vai para o bucket final, rejeitado não precisa ficar',
    registry: 'sicoob_document_registry',
    pathColumn: 'quarantine_path',
    dateColumn: 'scanned_at',
  },
  {
    bucket: 'mockup-art-files',
    retentionDays: 2 * 365,
    motivo: 'Arte de personalização do cooperado — prazo declarado de 2 anos após aprovação',
    registry: 'art_file_attachments',
    pathColumn: 'file_path',
    dateColumn: 'created_at',
  },
];

export interface StorageObject {
  /** Caminho relativo dentro do bucket. */
  path: string;
  /** ISO-8601. */
  created_at: string;
}

export interface RegistryRow {
  path: string;
  created_at: string;
}

export type Decisao =
  | { path: string; motivo: 'orfao' }
  | { path: string; motivo: 'expirado'; idadeDias: number };

export interface Resumo {
  bucket: string;
  totalObjetos: number;
  paraApagar: number;
  orfaos: number;
  expirados: number;
  /** Soma dos órfãos, em bytes — o desperdício de hoje. */
  bytesDesperdicados: number;
}

const DIA = 86_400_000;

export function idadeEmDias(dataIso: string, agora: Date): number {
  const t = Date.parse(dataIso);
  if (Number.isNaN(t)) return Number.NaN;
  return Math.floor((agora.getTime() - t) / DIA);
}

/**
 * Decide o que pode ser apagado.
 *
 * Regras, nesta ordem:
 * - sem linha no registro → **órfão** (apaga, desde que mais velho que a
 *   carência — o upload e o insert não são atômicos, então objeto de minutos
 *   atrás pode ser de uma operação em andamento);
 * - linha existe e a idade passou do prazo → **expirado**;
 * - linha existe e está dentro do prazo → **preserva**.
 *
 * Objeto com data ilegível nunca é apagado: na dúvida, preserva.
 */
export function decidirDescarte(input: {
  objetos: StorageObject[];
  registros: RegistryRow[];
  retencao: BucketRetention;
  agora: Date;
  /** Carência para órfão, em horas. Padrão 24. */
  carenciaHoras?: number;
}): Decisao[] {
  const carenciaHoras = input.carenciaHoras ?? 24;
  const registrados = new Set(input.registros.map((r) => r.path));
  const decisoes: Decisao[] = [];

  for (const objeto of input.objetos) {
    const idade = idadeEmDias(objeto.created_at, input.agora);
    if (Number.isNaN(idade)) continue;

    if (!registrados.has(objeto.path)) {
      if (idade * 24 >= carenciaHoras) decisoes.push({ path: objeto.path, motivo: 'orfao' });
      continue;
    }

    if (idade > input.retencao.retentionDays) {
      decisoes.push({ path: objeto.path, motivo: 'expirado', idadeDias: idade });
    }
  }

  return decisoes;
}

export function resumir(bucket: string, objetos: StorageObject[], decisoes: Decisao[]): Resumo {
  const tamanho = new Map(objetos.map((o) => [o.path, (o as StorageObject & { size?: number }).size ?? 0]));
  const orfaos = decisoes.filter((d) => d.motivo === 'orfao');
  return {
    bucket,
    totalObjetos: objetos.length,
    paraApagar: decisoes.length,
    orfaos: orfaos.length,
    expirados: decisoes.length - orfaos.length,
    bytesDesperdicados: orfaos.reduce((soma, d) => soma + (tamanho.get(d.path) ?? 0), 0),
  };
}

/** Só apaga de verdade quando pedido explicitamente; o padrão é relatório. */
export function deveExecutar(argv: string[]): boolean {
  return argv.includes('--executar');
}
