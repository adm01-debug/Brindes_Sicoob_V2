// QA-66: o DR afirma três proteções. Este modulo decide, a partir de evidencia
// medida no banco, se cada afirmacao e verdadeira. Regra pura, sem rede.
export const CLAIM_STATUS = {
  CONFIRMADA: 'CONFIRMADA',
  CONTRADITA: 'CONTRADITA',
  INDETERMINADA: 'INDETERMINADA',
};

export const DR_CLAIMS = [
  {
    id: 'pitr',
    docLine: 'docs/DR.md §2 (Snapshots PITR ativos para os últimos 7 dias)',
    text: 'PITR ativo com janela de 7 dias',
  },
  {
    id: 'versioning',
    docLine: 'docs/DR.md §2 (Versioning ativo em buckets)',
    text: 'Versionamento de objeto ligado nos buckets',
  },
  {
    id: 'replicacao',
    docLine: 'docs/DR.md §2 (Replicação regional automática)',
    text: 'Replicação regional do banco',
  },
];

// O addon de PITR e a janela de retencao so aparecem na Management API, que exige
// token pessoal. O que o banco prova e o mecanismo: WAL em archive_mode=on chegando
// ao destino. Sem isso, PITR e impossivel por definicao.
export function classifyArchive(evidence) {
  const { archiveMode, archivedCount, failedCount, archiveCommand } = evidence;
  if (archiveMode !== 'on') {
    return {
      status: CLAIM_STATUS.CONTRADITA,
      detail: `archive_mode=${archiveMode ?? 'desconhecido'}: sem arquivamento de WAL nao existe PITR`,
    };
  }
  if (!archiveCommand) {
    return {
      status: CLAIM_STATUS.CONTRADITA,
      detail: 'archive_mode=on sem archive_command: nenhum WAL sai do servidor',
    };
  }
  if (!archivedCount) {
    return {
      status: CLAIM_STATUS.CONTRADITA,
      detail: `archive_mode=on e archive_command definido, mas archived_count=${archivedCount}: nada foi arquivado`,
    };
  }
  return {
    status: CLAIM_STATUS.INDETERMINADA,
    detail:
      `mecanismo OK (${archivedCount} WAL arquivados, ${failedCount ?? 0} falhas), ` +
      'mas a janela de 7 dias e o addon de PITR so se confirmam na Management API/painel',
  };
}

export function classifyVersioning(buckets) {
  if (!Array.isArray(buckets) || buckets.length === 0) {
    return { status: CLAIM_STATUS.INDETERMINADA, detail: 'nenhum bucket legivel' };
  }
  const enabled = buckets.filter((b) => String(b.versioningStatus ?? '').toUpperCase() === 'ENABLED');
  const disabled = buckets.filter((b) => String(b.versioningStatus ?? '').toUpperCase() !== 'ENABLED');
  if (disabled.length === 0) {
    return { status: CLAIM_STATUS.CONFIRMADA, detail: `${enabled.length} bucket(s) com versionamento ligado` };
  }
  const nomes = disabled.map((b) => b.name).sort().join(', ');
  return {
    status: CLAIM_STATUS.CONTRADITA,
    detail: `${disabled.length}/${buckets.length} bucket(s) com versionamento DESLIGADO: ${nomes}`,
  };
}

export function classifyReplication(evidence) {
  const replicas = Number(evidence?.replicas ?? 0);
  const subscriptions = Number(evidence?.subscriptions ?? 0);
  if (replicas > 0) {
    return { status: CLAIM_STATUS.CONFIRMADA, detail: `${replicas} replica(s) em streaming` };
  }
  if (subscriptions > 0) {
    return { status: CLAIM_STATUS.CONFIRMADA, detail: `${subscriptions} assinatura(oes) logica(s)` };
  }
  return {
    status: CLAIM_STATUS.CONTRADITA,
    detail: 'pg_stat_replication e pg_subscription vazios: o banco nao tem replica',
  };
}

export function evaluateClaims(evidence) {
  const verdicts = {
    pitr: classifyArchive(evidence.archive ?? {}),
    versioning: classifyVersioning(evidence.buckets),
    replicacao: classifyReplication(evidence.replication ?? {}),
  };
  return DR_CLAIMS.map((claim) => ({ ...claim, ...verdicts[claim.id] }));
}

export function hasContradiction(claimVerdicts) {
  return claimVerdicts.some((c) => c.status === CLAIM_STATUS.CONTRADITA);
}