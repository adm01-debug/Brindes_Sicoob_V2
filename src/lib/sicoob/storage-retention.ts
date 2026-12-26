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

/**
 * PLA-T076 — revogação e recuperação.
 *
 * Revogar é diferente de apagar: quando o cooperado pede exclusão (LGPD art. 18)
 * ou quando o próprio pedido é cancelado, o arquivo sai de circulação mas a
 * operação precisa continuar auditável. O registro ganha um estado de
 * revogação com motivo, data e responsável; o objeto físico só sai na varredura
 * depois do prazo de carência da revogação — tempo de desfazer erro humano.
 */
export type EstadoRevogacao = {
  /** ISO-8601; null quando vigente. */
  revoked_at: string | null;
  revoked_reason: string | null;
};

/** Arquivo revogado continua recuperável dentro deste prazo. */
export const REVOGACAO_CARENCIA_DIAS = 30;

/** Motivos aceitos — cada um tem consequência jurídica diferente. */
export const MOTIVOS_REVOGACAO = [
  'pedido_lgpd',
  'pedido_cancelado',
  'substituido_por_versao_nova',
  'envio_indevido',
] as const;
export type MotivoRevogacao = (typeof MOTIVOS_REVOGACAO)[number];

export const ROTULO_MOTIVO_REVOGACAO: Record<MotivoRevogacao, string> = {
  pedido_lgpd: 'Exclusão solicitada pelo titular (LGPD)',
  pedido_cancelado: 'Pedido cancelado',
  substituido_por_versao_nova: 'Substituído por versão nova',
  envio_indevido: 'Enviado ao destinatário errado',
};

export type Revogacao =
  | { ok: true; motivo: MotivoRevogacao; detalhe: string }
  | { ok: false; erro: string };

/**
 * Valida um pedido de revogação. Quem revoga precisa dizer por quê: revogação
 * sem motivo verificável é indistinguível de perda de arquivo.
 */
export function validarRevogacao(input: {
  motivo: string;
  detalhe?: string | null;
  registrosAfetados: number;
}): Revogacao {
  if (input.registrosAfetados <= 0) {
    return { ok: false, erro: 'Nenhum arquivo encontrado para revogar.' };
  }
  if (!(MOTIVOS_REVOGACAO as readonly string[]).includes(input.motivo)) {
    return { ok: false, erro: 'Motivo de revogação inválido.' };
  }
  const detalhe = (input.detalhe ?? '').trim();
  const exigeDetalhe = input.motivo === 'envio_indevido' || input.motivo === 'pedido_lgpd';
  if (exigeDetalhe && detalhe.length < 20) {
    return {
      ok: false,
      erro: 'Este motivo exige detalhe de ao menos 20 caracteres para a trilha de auditoria.',
    };
  }
  return { ok: true, motivo: input.motivo as MotivoRevogacao, detalhe };
}

/**
 * Dentro da carência, a revogação pode ser desfeita: o arquivo voltou a ser
 * necessário. Depois dela, a recuperação exige restauração de backup.
 */
export function podeDesfazerRevogacao(
  estado: EstadoRevogacao,
  agora: Date,
  carenciaDias = REVOGACAO_CARENCIA_DIAS,
): boolean {
  if (!estado.revoked_at) return false;
  const dias = idadeEmDias(estado.revoked_at, agora);
  if (Number.isNaN(dias)) return false;
  return dias <= carenciaDias;
}

/** Prazo declarado ao titular: quando o arquivo deixa de existir. */
export function calcularExpurgo(
  criadoEm: string,
  retencao: BucketRetention,
): { expurgo_em: string | null; dias_restantes: number | null } {
  const base = Date.parse(criadoEm);
  if (Number.isNaN(base)) return { expurgo_em: null, dias_restantes: null };
  const expurgo = base + retencao.retentionDays * DIA;
  return {
    expurgo_em: new Date(expurgo).toISOString(),
    dias_restantes: Math.ceil((expurgo - Date.now()) / DIA),
  };
}

/**
 * Ensaio de recuperação: prova que o arquivo de um registro ainda pode ser
 * aberto. Retorna os problemas encontrados, no vocabulário de quem opera.
 */
export function avaliarEnsaioDeRecuperacao(
  amostra: { path: string; bucket: string; criado_em: string; revogado_em?: string | null }[],
  respostas: Map<string, 'ok' | 'ausente' | 'sem_permissao' | 'erro'>,
): { total: number; recuperados: number; falhas: { path: string; motivo: string }[] } {
  const falhas: { path: string; motivo: string }[] = [];
  let recuperados = 0;
  for (const item of amostra) {
    const chave = `${item.bucket}/${item.path}`;
    const resposta = respostas.get(chave) ?? 'erro';
    if (resposta === 'ok') {
      recuperados += 1;
      continue;
    }
    falhas.push({
      path: chave,
      motivo: DESCRICAO_RESPOSTA[resposta],
    });
  }
  return { total: amostra.length, recuperados, falhas };
}

const DESCRICAO_RESPOSTA: Record<'ausente' | 'sem_permissao' | 'erro', string> = {
  ausente: 'Arquivo não existe mais no bucket — restaurar do backup antes de prometer ao titular.',
  sem_permissao: 'Política do bucket bloqueia a leitura — conferir RLS e grant de storage.',
  erro: 'Falha ao abrir o arquivo — investigar antes de considerar o acervo recuperável.',
};

/** Amostra determinística: os mais antigos de cada motivo, para pegar o pior caso. */
export function amostraDoEnsaio<T extends { criado_em: string }>(itens: T[], tamanho = 25): T[] {
  return [...itens].sort((a, b) => a.criado_em.localeCompare(b.criado_em)).slice(0, tamanho);
}