#!/usr/bin/env node
/**
 * PLA-T076 — ensaio de recuperacao do acervo Sicoob.
 *
 * Prova que os arquivos ainda abrem. Sem isso, a politica de retencao e uma
 * promessa no papel: o GC pode ter apagado o que devia guardar, ou a politica
 * do bucket pode ter fechado o acesso ao que deveria estar disponivel.
 *
 * Pega os registros mais antigos ainda vigentes (o pior caso: sao os proximos a
 * expurgar) e tenta assinar uma URL curta para cada um. Nao baixa conteudo.
 *
 * Requer `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente.
 *
 * Uso:
 *   node scripts/sicoob/storage-recovery-drill.mjs            # relatorio
 *   node scripts/sicoob/storage-recovery-drill.mjs --json     # saida JSON
 *   node scripts/sicoob/storage-recovery-drill.mjs --limite 50
 *
 * Codigos de saida: 0 acervo integral, 1 alguma falha, 2 falta configuracao.
 */
import { createClient } from '@supabase/supabase-js';

import { avaliarEnsaioDeRecuperacao } from '../../src/lib/sicoob/storage-retention.ts';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const limiteIdx = argv.indexOf('--limite');
const limite = limiteIdx >= 0 ? Number(argv[limiteIdx + 1]) : 25;

const url = process.env.SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error('Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.');
  process.exit(2);
}

const supabase = createClient(url, chave, { auth: { persistSession: false } });

async function amostra() {
  const { data, error } = await supabase.rpc('list_sicoob_attachment_retention_sample', { p_limit: limite });
  if (error) throw new Error(`amostra: ${error.message}`);
  return data ?? [];
}

/** URL de 60 s: basta para provar que o arquivo abre, e nao vira link vazado. */
async function testar(item) {
  const { error } = await supabase.storage.from(item.bucket).createSignedUrl(item.object_path, 60);
  if (!error) return 'ok';
  const mensagem = error.message.toLowerCase();
  if (mensagem.includes('not found') || mensagem.includes('does not exist')) return 'ausente';
  if (mensagem.includes('policy') || mensagem.includes('denied') || mensagem.includes('permission')) {
    return 'sem_permissao';
  }
  return 'erro';
}

const itens = await amostra();
const respostas = new Map();
for (const item of itens) {
  respostas.set(`${item.bucket}/${item.object_path}`, await testar(item));
}

const resultado = avaliarEnsaioDeRecuperacao(
  itens.map((i) => ({
    bucket: i.bucket,
    path: i.object_path,
    criado_em: i.created_at,
    revogado_em: i.revoked_at ?? null,
  })),
  respostas,
);

if (json) {
  console.log(JSON.stringify(resultado, null, 2));
} else {
  console.log(`Ensaio de recuperacao: ${resultado.recuperados}/${resultado.total} arquivos abriram.`);
  for (const falha of resultado.falhas) {
    console.log(`  FALHA ${falha.path}: ${falha.motivo}`);
  }
  if (resultado.total === 0) {
    console.log('  Nenhum anexo registrado: nada a ensaiar.');
  }
}

process.exit(resultado.falhas.length === 0 ? 0 : 1);