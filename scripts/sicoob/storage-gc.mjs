#!/usr/bin/env node
/**
 * SIC-101 — varredura de órfãos e expirados nos buckets Sicoob.
 *
 * Por padrão **só relata**. Para apagar é preciso `--executar`, e mesmo assim
 * há um teto (`--limite`, padrão 200 objetos): uma regra errada apagando mil
 * arquivos de uma vez não tem volta.
 *
 * A decisão de o que apagar vive em `src/lib/sicoob/storage-retention.ts`
 * (testada). Este arquivo só busca, decide e executa.
 *
 * Requer `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente.
 *
 * Uso:
 *   node scripts/sicoob/storage-gc.mjs                # relatório
 *   node scripts/sicoob/storage-gc.mjs --json         # relatório em JSON
 *   node scripts/sicoob/storage-gc.mjs --executar     # apaga (até --limite)
 *   node scripts/sicoob/storage-gc.mjs --executar --limite 50
 */
import { createClient } from '@supabase/supabase-js';

import { SICOOB_BUCKETS, decidirDescarte, deveExecutar, resumir } from '../../src/lib/sicoob/storage-retention.ts';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const executar = deveExecutar(argv);
const limiteIdx = argv.indexOf('--limite');
const limite = limiteIdx >= 0 ? Number(argv[limiteIdx + 1]) : 200;

const url = process.env.SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error('Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.');
  process.exit(2);
}

const supabase = createClient(url, chave, { auth: { persistSession: false } });

async function listarTudo(bucket) {
  const saida = [];
  const paginas = 50;
  for (let offset = 0; offset < 100_000; offset += paginas) {
    const { data, error } = await supabase.storage.from(bucket).list('', { limit: paginas, offset });
    if (error) throw new Error(`${bucket}: ${error.message}`);
    if (!data?.length) break;
    for (const obj of data) {
      if (obj.id === null) continue; // pasta
      saida.push({
        path: obj.name,
        created_at: obj.created_at ?? obj.updated_at ?? '',
        size: obj.metadata?.size ?? 0,
      });
    }
    if (data.length < paginas) break;
  }
  return saida;
}

async function registrosDe(retencao) {
  const { data, error } = await supabase
    .from(retencao.registry)
    .select(`${retencao.pathColumn}, ${retencao.dateColumn}`);
  if (error) throw new Error(`${retencao.registry}: ${error.message}`);
  return (data ?? []).map((row) => ({ path: row[retencao.pathColumn], created_at: row[retencao.dateColumn] }));
}

const resumos = [];
const planos = [];

for (const retencao of SICOOB_BUCKETS) {
  const objetos = await listarTudo(retencao.bucket);
  const registros = await registrosDe(retencao);
  const decisoes = decidirDescarte({ objetos, registros, retencao, agora: new Date() });
  resumos.push(resumir(retencao.bucket, objetos, decisoes));
  planos.push({ retencao, decisoes: decisoes.slice(0, limite) });
}

if (executar) {
  for (const { retencao, decisoes } of planos) {
    if (!decisoes.length) continue;
    const { error } = await supabase.storage.from(retencao.bucket).remove(decisoes.map((d) => d.path));
    if (error) {
      console.error(`falha ao apagar em ${retencao.bucket}: ${error.message}`);
      continue;
    }
    console.log(`${retencao.bucket}: ${decisoes.length} objeto(s) removido(s)`);
  }
}

if (json) {
  console.log(JSON.stringify({ resumos, modo: executar ? 'executar' : 'relatorio' }, null, 2));
} else {
  console.log(executar ? '=== execucao' : '=== relatorio (nada foi apagado)');
  for (const r of resumos) {
    console.log(
      `${r.bucket}: ${r.totalObjetos} objeto(s) · ${r.orfaos} orfao(s) · ${r.expirados} expirado(s) · ${r.bytesDesperdicados} B desperdicados`,
    );
  }
  console.log('\nPara apagar de verdade: --executar');
}
