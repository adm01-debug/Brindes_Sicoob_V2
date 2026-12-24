import { sh } from '../lib.mjs';

const MAX_LINHAS = 60;

/** Gates que o projeto já tem, agregados no mesmo relatório. `autofix` aponta a correção sem IA, se existir. */
const CHECKERS = [
  { id: 'cores-hardcoded', script: 'check-sicoob-hardcoded-colors.mjs', severity: 'baixa', kind: 'falha', autofix: 'npm run autofix:apply -- --steps colors' },
  { id: 'seller-scope', script: 'check-seller-scope.mjs', severity: 'alta', kind: 'falha' },
  { id: 'edge-autorizacao', script: 'check-edge-authorization.mjs', severity: 'alta', kind: 'falha' },
  { id: 'edge-log-estruturado', script: 'check-edge-structured-logging.mjs', severity: 'media', kind: 'falha' },
  { id: 'edge-request-id', script: 'check-edge-request-id-propagation.mjs', severity: 'media', kind: 'falha' },
  { id: 'rota-errorelement', script: 'check-route-error-element.mjs', severity: 'media', kind: 'falha' },
  { id: 'aschild-aninhado', script: 'check-aschild-nesting.mjs', severity: 'media', kind: 'falha' },
  { id: 'rota-ref', script: 'check-route-ref-usage.mjs', severity: 'media', kind: 'falha' },
  { id: 'migration-imutavel', script: 'check-migration-immutability.mjs', severity: 'alta', kind: 'falha', staleSensitive: true },
<<<<<<< HEAD
=======
  { id: 'migration-segura', script: 'check-migration-safety.mjs', severity: 'alta', kind: 'falha' },
  { id: 'sql-dialect', script: 'check-sql-dialect.mjs', severity: 'alta', kind: 'falha' },
  { id: 'test-quarantine', script: 'check-test-quarantine.mjs', severity: 'media', kind: 'falha' },
  { id: 'test-layout', script: 'check-test-layout.mjs', severity: 'media', kind: 'falha' },
  { id: 'workflow-supply-chain', script: 'check-workflow-supply-chain.mjs', severity: 'alta', kind: 'falha' },
  { id: 'workflow-alertas', script: 'check-workflow-alertas.mjs', severity: 'media', kind: 'falha' },
  { id: 'readonly-mode', script: 'check-readonly-mode.mjs', severity: 'alta', kind: 'falha' },
  { id: 'vercel-deployment-gate', script: 'check-vercel-deployment-gate.mjs', severity: 'alta', kind: 'falha' },
>>>>>>> 2cfea7b88 (feat(dr): modo leitura real, pagina de manutencao e SLO 4 corrigido (DOC-33, DOC-35))
];

export default CHECKERS.map((c) => ({
  id: `gate-${c.id}`,
  kind: c.kind,
  severity: c.severity,
  title: `Gate existente falhou: scripts/${c.script}`,
  fix: c.autofix ?? 'manual (ver a saída do próprio script)',
  run(ctx) {
    const r = sh('node', [`scripts/${c.script}`], ctx.root);
    if (r.status === 0) return { items: [] };
    if (c.staleSensitive && ctx.behind > 0) {
      // `error` (e não `note`): a comparação diária só ignora a regra quando ela tem erro. Com `note` o resultado
      // "sem itens" era lido como "o achado foi resolvido".
      return { items: [], error: `inconclusivo: o clone está ${ctx.behind} commit(s) atrás de origin/main, o gate compara contra a base e acusaria arquivos que só faltam aqui` };
    }
    // Falha de EXECUÇÃO (dependência ausente, exceção não tratada, morto por sinal/timeout) não é violação:
    // vira erro da regra = inconclusivo, para a comparação nunca anunciar "resolvido" o que não foi verificado.
    const ansiTxt = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
    const saida = ((r.stdout ?? '') + '\n' + (r.stderr ?? '')).replace(ansiTxt, '');
    // O Node imprime o rodapé "Node.js vX" em toda exceção não tratada; um gate que só reporta violação com exit(1) não imprime.
    if (r.error || r.status === null || /^Node\.js v\d+\./m.test(saida)) {
      const causa = r.error?.message ?? (r.signal ? `morto por ${r.signal}` : (saida.split('\n').find((l) => /Error\b|Cannot find/.test(l)) ?? `exit ${r.status}`).trim());
      return { items: [], error: `o gate scripts/${c.script} não executou (${causa.slice(0, 200)}); resultado inconclusivo` };
    }
    // Mantém TODAS as linhas de detalhe (arquivo/ocorrência), não só o cabeçalho: é o que identifica cada achado
    // e permite a comparação entre dias enxergar "corrigi este, apareceu aquele". Só tira cor ANSI, linhas vazias e repetidas.
    const unicas = [...new Set(saida.split('\n').map((l) => l.trim()).filter(Boolean))];
    const out = unicas.slice(0, MAX_LINHAS);
    // Conta sobre as linhas ÚNICAS: comparar com o total bruto (repetidas incluídas) inventava uma linha "omitida".
    if (unicas.length > out.length) out.push(`… +${unicas.length - out.length} linha(s) omitida(s); rode scripts/${c.script} para ver tudo`);
    return { items: out.length ? out : [`exit ${r.status} (sem detalhe parseável)`] };
  },
}));
