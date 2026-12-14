#!/usr/bin/env node
// Etapa 9 do `docs/plano-implementacao/plano-reconciliacao-50-etapas.md`:
// rotula cada migration do repositório com exatamente um dos quatro rótulos do
// plano e grava `supabase/migrations_manifest.json` com SHA-256 por arquivo.
//
// Continua, não substitui, o que o agente de 16/09/2026 começou: ele classificou
// 42 de 503 e escreveu em `supabase/migrations_archive/README.md` que os ~461
// restantes "não foram classificados individualmente — não há evidência de que
// sejam superados, apenas não foram auditados". Este script fecha a parte
// mecânica desse trabalho; o rótulo `superada` continua exigindo evidência
// humana, por isso vem de uma lista curada e não de heurística.
//
// NUNCA escreve no banco: só `SELECT` de catálogo, com `readOnly: true`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import {
  collectLocalMigrations,
  normalizedSql,
} from './check-migration-ledger-drift.mjs';
import { createSupabaseSqlClient } from './supabase-sql-client.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROJECT_REF = 'cfmzkthhgliqelozlmwu';
const DESTINO = join(ROOT, 'supabase', 'migrations_manifest.json');

/**
 * `superada` = o objeto não existe em produção E a capacidade mudou de lugar ou
 * foi abandonada de propósito. Isso não é inferível do SQL: exige saber para
 * onde a capacidade foi. Então mora aqui, com o motivo e a evidência, e não numa
 * heurística. Cada entrada veio de uma verificação registrada em doc.
 */
export const SUPERADAS_CURADAS = {
  // Cluster de 16/09/2026, já arquivado em `supabase/migrations_archive/2025/`
  // (19 arquivos, todos com prefixo de versão `20250103`). Evidência no README
  // daquele diretório, confirmada ao vivo pelo autor: nenhuma de products,
  // categories, companies, roles, gamification_points, badges, achievements
  // existe no banco, e `src/hooks/useProducts.ts` mostra que produto vem do
  // catálogo externo `doufsxqlfjyuvxuezpln`.
  '20250103': 'schema legado de gamificação/catálogo local; catálogo passou ao serviço externo doufsxqlfjyuvxuezpln (supabase/migrations_archive/README.md)',
  // Mesmo motivo, ainda em `supabase/migrations/`: declara `products`,
  // `categories` e companhia, que não existem em produção.
  '20250102000000': 'catálogo local superado pelo catálogo externo doufsxqlfjyuvxuezpln (mesma evidência do cluster 20250103)',
  // Lote classificado em 02/12/2026 com prova no banco oficial e um cético
  // encarregado de derrubar cada veredito de arquivamento (dos 28 examinados,
  // o cético barrou 19 e manteve 1 — só estes 5 passaram).
  '20241231000000': 'filtros salvos passaram ao desenho de 20260317213620 (mesmas colunas, na mesma ordem, de produção); a coluna entity_type deste arquivo não existe e o front usa `context` (src/components/filters/FilterPresets.ts:39)',
  '20251214200524': 'catálogo local (tabela products) superado pelo catálogo externo doufsxqlfjyuvxuezpln (supabase/functions/_shared/external-db-config.ts:19-20); product_sync_logs foi refeita por 20260416200310, que bate coluna por coluna com produção',
  '20251215011449': 'generated_mockups passou ao desenho de 20260312115440:3-33, que bate com as 20 colunas e os tipos de produção',
  '20251215164521': 'product_views passou a 20260305220938:15-27 e search_analytics a 20260416231127, ambas com a forma que está em produção',
  '20251220110803': 'quote_templates recriada por 20260320171208:138-160 com a mesma lista de colunas, já em `CREATE TABLE IF NOT EXISTS`',
  // Segundo lote de 02/12/2026, mesmo método: dos 45 examinados o cético barrou
  // 17 e mandou manter 5; estes passaram.
  '20251220181526': 'tabela public.follow_up_reminders passou ao desenho de 20260317214344_7220ff37-54d9-40bb-84f7-024f87321175.sql:46-65, que e o que esta em producao',
  '20251227100002': 'colunas em quote_approval_tokens passou ao desenho de 20260402112639_5bd2b86f-e2ed-4592-ba30-28e73bd297ef.sql:1-47, que e o que esta em producao',
  '20251227100004': 'tabela audit_log passou ao desenho de 20260916190000_create_audit_log.sql:15-47, que e o que esta em producao',
  '20260107013155': 'tabela public.mockup_drafts passou ao desenho de 20260304014707_95817329-52c7-48ca-960b-90a29516b4cb.sql:3-20, que e o que esta em producao',
  '20260108173818': 'tabela public.category_icons com UNIQUE passou ao desenho de 20260305220938_80f39c81-955b-4452-bbeb-4d133bd3009f.sql:3-13, que e o que esta em producao',
  '20260109202835': 'tabela public.audit_log passou ao desenho de 20260916190000_create_audit_log.sql:15-43, que e o que esta em producao',
  '20260208141021': 'bucket storage art-files passou ao desenho de 20260416195918_397d6363-83a0-45f5-a8f6-ea33e21352a6.sql:45-58, que e o que esta em producao',
  '20260503151319': 'tipo app_role passou ao desenho de 001_notification_system.sql, que e o que esta em producao',
  // Lote curado em 12/12/2026: 14 versoes que estao em `supabase/migrations/`
  // mas nunca foram escrituradas no ledger (drift 261 no ledger x 757 arquivos).
  // Nenhuma tem contraparte binariamente igual entre as 261 versoes do ledger,
  // ou seja: nao e reedicao literal de arquivo ja aplicado, e sim efeito ja
  // efetivo por outro timestamp. Prova ao vivo em producao (12/12/2026): todos
  // os objetos declarados existem, as definicoes carregam a logica do arquivo
  // (conferidas por pg_get_functiondef) e os tres arquivos que agendam cron tem
  // job ativo em cron.job. Reaplicar qualquer um deles seria risco de regressao.
  '20261202160000': 'tabela pa_budget_adjustments e funcao salvar_verba_pa existem em producao com a trilha do ajuste (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261202170000': 'funcao sicoob_actor_can_approve existe em producao (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261203020000': 'tabela monthly_health_reports existe e o cron sicoob-monthly-health-report esta agendado (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261204231000': 'funcoes dispatch_seasonal_peak_reminders e get_client_seasonality_para_lembrete existem, cron sicoob-seasonal-peak-reminders ativo (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261206050000': 'funcao process_export_queue_v3 existe com EXECUTE revogado de anon e authenticated, que e o efeito do arquivo (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207000000': 'funcoes apply_optimization_action e enqueue_optimization existem em producao com a logica do arquivo (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207140000': 'tabela scheduled_notifications existe, claim/finish_scheduled_notification existem e o cron scheduled-reports-worker esta ativo (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207190000': 'funcoes snapshot_hardening_status, check_hardening_status e notify_hardening_regression existem em producao (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207230000': 'confirm_sicoob_order, escalate_sicoob_order_above_board_ceiling e sicoob_order_exceeds_board_ceiling existem e citam board_ceiling/teto (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207270000': 'dispatch_sicoob_quote_consolidation existe e desdobra por consolidation_id, coluna presente em sicoob_orders (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207290000': 'validate_quote_real_discount existe em producao; o conteudo do arquivo esta contido em 20261207430000 (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261207350000': 'reedicao sem wrapper transacional de 20261207000000: mesmas funcoes, presentes em producao (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261209200000': 'funcao reconciliar_estrutura_legada existe em producao (prova em supabase/migrations_archive/README.md, secao 2026-12)',
  '20261209210000': 'reedicao sem DROP POLICY de 20261209200000: mesma funcao, presente em producao (prova em supabase/migrations_archive/README.md, secao 2026-12)',
};

/**
 * Migrations cujos objetos existem em produção com a forma DESTE arquivo, mas cuja
 * versão não está no ledger: foram aplicadas fora do fluxo versionado. Não são
 * `superada` (nada mudou de lugar) nem `nunca-aplicada` (o efeito está no banco).
 * Mesmo lote e mesmo método de 02/12/2026 das entradas novas acima.
 */
export const APLICADAS_POR_FORA_CURADAS = {
  '20260304014416': 'user_onboarding, expert_conversations, expert_messages e seller_carts existem em produção com a forma deste arquivo; versão ausente do ledger',
  '20260304014707': 'mockup_drafts e magic_up_generations existem em produção com a forma deste arquivo, com as 2 policies que ele declara; versão ausente do ledger',
  '20260416232134': 'saved_trends_views existe em produção com as 6 colunas e a policy deste arquivo; versão ausente do ledger',
  // Segundo lote de 02/12/2026.
  '20260214005421': 'tabela public.simulator_wizard_drafts existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260216110718': 'tabela public.magic_up_generations existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260220001443': 'tabelas public.ip_whitelist, public.city_whitelist, public existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260226200633': 'TABLE public.cart_templates existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260304004120': 'TYPE public.app_role existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260305220938': 'TABLEs public.category_icons, product_views, product_group existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260314133410': 'TABLE public.query_telemetry existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260317194959': 'TYPE public.org_role existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260405151750': 'tabela public.voice_command_logs existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260406202212': 'tabela public.ai_usage_logs existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260419185334': 'tabela public.connection_test_history existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260420123931': 'tabelas public.favorite_lists, public.favorite_items, publ existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260502144243': 'tabelas public.sicoob_orders, public.sicoob_order_items, p existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260502145927': 'tabela public.sicoob_approval_requests existe em producao com a forma deste arquivo; versao ausente do ledger',
  '20260513180124': 'renomeia admin_audit_log -> admin_audit_log_old existe em producao com a forma deste arquivo; versao ausente do ledger',
};

/**
 * `normalizedSql` remove comentário mas PRESERVA literal e corpo com
 * dollar-quote — de propósito, porque ele existe para comparar SQL. Para
 * *extrair nome de objeto* isso engana: um `CREATE TABLE` citado dentro do
 * corpo de uma função, ou numa string, seria contado como tabela declarada, e
 * objeto declarado a mais vira rótulo errado. Então aqui o corpo e o literal
 * saem depois de o comentário sair.
 */
export function semCorpoNemLiteral(textoNormalizado) {
  return textoNormalizado
    .replace(/\$([A-Za-z_][\w]*|)\$[\s\S]*?\$\1\$/g, " '' ")
    .replace(/'(?:''|[^'])*'/g, " '' ");
}

/** Objetos que uma migration cria ou altera, por classe. */
export function objetosDeclarados(sql) {
  const limpo = semCorpoNemLiteral(normalizedSql(sql));
  const pegar = (re, mapa = (m) => m[1]) => {
    const achados = new Set();
    for (const m of limpo.matchAll(re)) {
      const valor = mapa(m);
      if (valor) achados.add(valor.toLowerCase().replace(/^"|"$/g, ''));
    }
    return [...achados];
  };
  const qualificado = '(?:"?[a-z0-9_]+"?\\s*\\.\\s*)?"?([a-z0-9_]+)"?';
  return {
    tabelas: pegar(
      new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?:ONLY\\s+)?${qualificado}`, 'gi'),
    ),
    indices: pegar(
      /CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?"?([a-z0-9_]+)"?\s+ON/gi,
    ),
    funcoes: pegar(
      new RegExp(`CREATE\\s+(?:OR\\s+REPLACE\\s+)?FUNCTION\\s+${qualificado}`, 'gi'),
    ),
    triggers: pegar(
      /CREATE\s+(?:OR\s+REPLACE\s+)?(?:CONSTRAINT\s+)?TRIGGER\s+"?([a-z0-9_]+)"?/gi,
    ),
    tipos: pegar(new RegExp(`CREATE\\s+TYPE\\s+${qualificado}\\s+AS\\s+ENUM`, 'gi')),
    policies: [
      ...new Set(
        [
          ...limpo.matchAll(
            new RegExp(`CREATE\\s+POLICY\\s+(?:"([^"]+)"|([a-z0-9_]+))\\s+ON\\s+${qualificado}`, 'gi'),
          ),
        ].map((m) => `${(m[3] ?? '').toLowerCase()}::${m[1] ?? m[2] ?? ''}`),
      ),
    ],
    colunas: [
      ...new Set(
        [
          ...limpo.matchAll(
            new RegExp(
              `ALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?(?:ONLY\\s+)?${qualificado}\\s+ADD\\s+COLUMN\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?"?([a-z0-9_]+)"?`,
              'gi',
            ),
          ),
        ].map((m) => `${m[1].toLowerCase()}.${m[2].toLowerCase()}`),
      ),
    ],
  };
}

/** Statements que, aplicados no estado atual do banco, falhariam. */
export function conflitosComProducao(sql, inventario) {
  const limpo = semCorpoNemLiteral(normalizedSql(sql));
  const conflitos = [];
  const qualificado = '(?:"?[a-z0-9_]+"?\\s*\\.\\s*)?"?([a-z0-9_]+)"?';

  // `CREATE TABLE` sem IF NOT EXISTS de tabela que já existe: 42P07.
  for (const m of limpo.matchAll(
    new RegExp(`CREATE\\s+TABLE\\s+(?!IF\\s+NOT\\s+EXISTS)(?:ONLY\\s+)?${qualificado}`, 'gi'),
  )) {
    const tabela = m[1].toLowerCase();
    if (inventario.colunasPorTabela[tabela]) {
      conflitos.push({ codigo: '42P07', detalhe: `CREATE TABLE ${tabela} já existe` });
    }
  }

  // `CREATE INDEX` citando coluna que a tabela de produção não tem: 42703.
  for (const m of limpo.matchAll(
    new RegExp(
      `CREATE\\s+(?:UNIQUE\\s+)?INDEX\\s+(?:CONCURRENTLY\\s+)?(?:IF\\s+NOT\\s+EXISTS\\s+)?"?[a-z0-9_]+"?\\s+ON\\s+${qualificado}\\s*\\(([^)]*)\\)`,
      'gi',
    ),
  )) {
    const tabela = m[1].toLowerCase();
    const colunas = inventario.colunasPorTabela[tabela];
    if (!colunas) continue;
    for (const palavra of m[2].toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []) {
      if (RUIDO_DE_INDICE.has(palavra)) continue;
      if (!colunas.includes(palavra)) {
        conflitos.push({
          codigo: '42703',
          detalhe: `INDEX em ${tabela}(${palavra}) — coluna não existe`,
        });
        break;
      }
    }
  }
  return conflitos;
}

// Palavras que aparecem dentro de `(...)` de um índice e não são coluna.
const RUIDO_DE_INDICE = new Set([
  'asc', 'desc', 'nulls', 'first', 'last', 'text', 'gin', 'gist', 'btree', 'hash',
  'lower', 'upper', 'coalesce', 'to_tsvector', 'date_trunc', 'now', 'jsonb_ops',
  'jsonb_path_ops', 'gin_trgm_ops', 'gist_trgm_ops', 'varchar_pattern_ops',
  'text_pattern_ops', 'int4_ops', 'tsvector',
]);

/**
 * Um dos quatro rótulos do plano. A ordem das perguntas importa: conflito vem
 * antes de tudo, porque um arquivo que não aplica não pode ser chamado de
 * `nunca-aplicada` como se fosse pendência legítima.
 */
export function rotular({ versao, declarados, conflitos, noLedger, inventario }) {
  if (noLedger) return { rotulo: 'aplicada', porque: 'versão presente no ledger de produção' };

  const ausentes = objetosAusentes(declarados, inventario);
  const total = contarDeclarados(declarados);

  // Veredito curado vem antes do conflito mecânico de propósito: um arquivo superado
  // conflita JUSTAMENTE porque a capacidade mudou de lugar, e dizer só `conflitante`
  // esconde o que fazer com ele. O conflito segue registrado no campo `conflitos`.
  if (SUPERADAS_CURADAS[versao]) {
    return { rotulo: 'superada', porque: SUPERADAS_CURADAS[versao] };
  }
  if (APLICADAS_POR_FORA_CURADAS[versao]) {
    return { rotulo: 'aplicada', porque: APLICADAS_POR_FORA_CURADAS[versao] };
  }
  if (conflitos.length > 0) {
    return {
      rotulo: 'conflitante',
      porque: `não aplica no estado atual: ${conflitos.map((c) => `${c.codigo} ${c.detalhe}`).join('; ')}`,
    };
  }
  if (total === 0) {
    return {
      rotulo: 'nunca-aplicada',
      porque: 'não declara objeto nomeado (DML, GRANT, COMMENT ou DROP) — efeito não verificável pelo catálogo',
    };
  }
  if (ausentes.length === 0) {
    return {
      rotulo: 'aplicada',
      porque: `fora do ledger, mas os ${total} objetos que declara existem em produção (aplicada por fora do fluxo versionado)`,
    };
  }
  return {
    rotulo: 'nunca-aplicada',
    porque: `${ausentes.length} de ${total} objetos não existem em produção: ${ausentes.slice(0, 5).join(', ')}${ausentes.length > 5 ? ' …' : ''}`,
  };
}

export function contarDeclarados(d) {
  return d.tabelas.length + d.indices.length + d.funcoes.length + d.triggers.length +
    d.tipos.length + d.policies.length + d.colunas.length;
}

export function objetosAusentes(d, inv) {
  const ausentes = [];
  for (const t of d.tabelas) if (!inv.tabelas.includes(t)) ausentes.push(`tabela ${t}`);
  for (const i of d.indices) if (!inv.indices.includes(i)) ausentes.push(`índice ${i}`);
  for (const f of d.funcoes) if (!inv.funcoes.includes(f)) ausentes.push(`função ${f}`);
  for (const g of d.triggers) if (!inv.triggers.includes(g)) ausentes.push(`trigger ${g}`);
  for (const tp of d.tipos) if (!inv.tipos.includes(tp)) ausentes.push(`tipo ${tp}`);
  for (const p of d.policies) if (!inv.policies.includes(p)) ausentes.push(`policy ${p}`);
  for (const c of d.colunas) {
    const [tabela, coluna] = c.split('.');
    const cols = inv.colunasPorTabela[tabela];
    if (cols && !cols.includes(coluna)) ausentes.push(`coluna ${c}`);
  }
  return ausentes;
}

const INVENTARIO_SQL = `
select json_build_object(
  'ledger', (select coalesce(json_agg(version), '[]'::json) from supabase_migrations.schema_migrations),
  'tabelas', (select coalesce(json_agg(distinct table_name), '[]'::json) from information_schema.tables),
  'colunasPorTabela', (select coalesce(json_object_agg(table_name, cols), '{}'::json) from (
      select table_name, json_agg(column_name order by column_name) as cols
      from information_schema.columns where table_schema = 'public' group by table_name) t),
  'indices', (select coalesce(json_agg(distinct indexname), '[]'::json) from pg_indexes),
  'policies', (select coalesce(json_agg(distinct tablename || '::' || policyname), '[]'::json) from pg_policies),
  'triggers', (select coalesce(json_agg(distinct tgname), '[]'::json) from pg_trigger where not tgisinternal),
  'funcoes', (select coalesce(json_agg(distinct p.proname), '[]'::json) from pg_proc p),
  'tipos', (select coalesce(json_agg(distinct typname), '[]'::json) from pg_type where typtype = 'e')
) as inventario`;

/** Normaliza o inventário vindo do banco ou de arquivo para minúsculas. */
export function normalizarInventario(bruto) {
  const baixa = (lista) => (lista ?? []).map((v) => String(v).toLowerCase());
  const colunasPorTabela = {};
  for (const [tabela, cols] of Object.entries(bruto.colunasPorTabela ?? {})) {
    colunasPorTabela[tabela.toLowerCase()] = baixa(cols);
  }
  return {
    ledger: (bruto.ledger ?? []).map(String),
    tabelas: baixa(bruto.tabelas),
    colunasPorTabela,
    indices: baixa(bruto.indices),
    // policy guarda o nome como foi criado; só a tabela vai para minúscula.
    policies: (bruto.policies ?? []).map((p) => {
      const i = String(p).indexOf('::');
      return i < 0 ? String(p) : `${String(p).slice(0, i).toLowerCase()}${String(p).slice(i)}`;
    }),
    triggers: baixa(bruto.triggers),
    funcoes: baixa(bruto.funcoes),
    tipos: baixa(bruto.tipos),
  };
}

export function montarManifesto(arquivos, inventario, { root = ROOT, agora } = {}) {
  const noLedger = new Set(inventario.ledger);
  const entradas = arquivos
    .filter((f) => !f.invalid_name)
    .map((f) => {
      const sql = readFileSync(join(root, f.path), 'utf8');
      const declarados = objetosDeclarados(sql);
      // Mede sempre: o veredito curado de `rotular` já vence o conflito, e arquivar
      // o arquivo não pode apagar a Medição que ele existe para registrar.
      const conflitos = conflitosComProducao(sql, inventario);
      const { rotulo, porque } = rotular({
        versao: f.version,
        declarados,
        conflitos,
        noLedger: noLedger.has(f.version),
        inventario,
      });
      return {
        versao: f.version,
        caminho: f.path,
        arquivada: Boolean(f.archived),
        sha256: createHash('sha256').update(sql).digest('hex'),
        rotulo,
        porque,
        objetos_declarados: contarDeclarados(declarados),
        conflitos: conflitos.map((c) => `${c.codigo} ${c.detalhe}`),
      };
    })
    .sort((a, b) => (a.versao < b.versao ? -1 : a.versao > b.versao ? 1 : 0));

  const porRotulo = {};
  for (const e of entradas) porRotulo[e.rotulo] = (porRotulo[e.rotulo] ?? 0) + 1;

  return {
    gerado_por: 'scripts/db/classify-migrations-manifest.mjs',
    etapa: 'Etapa 9 de docs/plano-implementacao/plano-reconciliacao-50-etapas.md',
    medido_em: agora ?? null,
    projeto: PROJECT_REF,
    total: entradas.length,
    por_rotulo: porRotulo,
    no_ledger: inventario.ledger.length,
    rotulos: {
      aplicada: 'o efeito está no banco — ou a versão está no ledger, ou todo objeto que declara existe',
      superada: 'objeto não existe e a capacidade mudou de lugar; exige evidência curada em SUPERADAS_CURADAS',
      'nunca-aplicada': 'objeto não existe e não há evidência de que tenha sido superada',
      conflitante: 'não aplica no estado atual do banco (42P07/42703) — é o que trava o replay do schema',
    },
    entradas,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const deArquivo = args.indexOf('--inventario');
  let bruto;
  if (deArquivo >= 0) {
    bruto = JSON.parse(readFileSync(args[deArquivo + 1], 'utf8'));
  } else {
    const client = await createSupabaseSqlClient({
      projectRef: PROJECT_REF,
      readOnly: true,
      applicationName: 'sicoob-classificacao-migrations',
    });
    await client.connect();
    try {
      const { rows } = await client.query(INVENTARIO_SQL);
      bruto = rows[0].inventario;
    } finally {
      await client.end?.();
    }
  }

  const inventario = normalizarInventario(bruto);
  const arquivos = collectLocalMigrations(ROOT);
  const manifesto = montarManifesto(arquivos, inventario, {
    agora: new Date().toISOString(),
  });

  if (args.includes('--escrever')) {
    writeFileSync(DESTINO, `${JSON.stringify(manifesto, null, 2)}\n`);
    console.log(`supabase/migrations_manifest.json gravado: ${manifesto.total} entradas`);
  }
  const resumo = Object.entries(manifesto.por_rotulo)
    .sort((a, b) => b[1] - a[1])
    .map(([r, n]) => `${r}=${n}`)
    .join(' ');
  console.log(
    `${manifesto.total} migrations (${inventario.ledger.length} no ledger) → ${resumo}`,
  );
  const semRotulo = manifesto.entradas.filter((e) => !e.rotulo).length;
  if (semRotulo > 0) {
    console.error(`::error::${semRotulo} arquivos sem rótulo — o aceite da Etapa 9 exige zero`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`::error title=Classificação falhou::${error.message}`);
    process.exitCode = 1;
  });
}
