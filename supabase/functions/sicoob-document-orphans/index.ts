/**
 * PLA-T074 — coleta agendada de arquivos órfãos do Storage documental Sicoob.
 *
 * Chamada só pelo pg_cron `sicoob-document-orphans` (migration
 * 20261222120000_pla_t074_coleta_orfaos_storage.sql) via
 * `dispatch_internal_edge`, com `x-sicoob-internal-secret`. Nunca pelo navegador.
 *
 * A decisão de apagar mora em `policy.ts` (função pura, testada em
 * `policy.test.ts`). Aqui só se lê o estado real (Storage + tabelas que
 * apontam para os buckets) e se executa o plano em lotes. Qualquer leitura
 * incompleta aborta a rodada: nunca se decide com metade do estado.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { getCorsHeaders } from '../_shared/cors.ts';
import { requireInternalService } from '../_shared/internal-service-auth.ts';
import { guardPublicEndpoint, publicEndpointBudgets } from '../_shared/public-endpoint-guard.ts';
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import {
  FINAL_BUCKET,
  QUARANTINE_BUCKET,
  coletarOrfaos,
  type ObjetoStorage,
  type Referencias,
} from './policy.ts';

const PAGINA = 1000;
const MAX_PAGINAS = 100;
const MAX_LISTAGENS = 2000;
const MAX_PROFUNDIDADE = 8;

// Sem schema gerado aqui: a tipagem do banco vem do que cada consulta
// seleciona, e o que importa é o valor devolvido em tempo de execução.
type Cliente = ReturnType<typeof createClient<any, 'public', any>>;

function json(req: Request, body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function paginar<T>(
  buscar: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const linhas: T[] = [];
  let de = 0;
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
    const { data, error } = await buscar(de, de + PAGINA - 1);
    if (error) throw error;
    const lote = (data ?? []) as T[];
    linhas.push(...lote);
    if (lote.length < PAGINA) return linhas;
    de += lote.length;
  }
  throw new Error('paginacao_truncada');
}

async function listarObjetos(admin: Cliente, bucket: string): Promise<ObjetoStorage[]> {
  const objetos: ObjetoStorage[] = [];
  let listagens = 0;

  async function descer(prefixo: string, profundidade: number): Promise<void> {
    if (profundidade > MAX_PROFUNDIDADE) throw new Error('profundidade_excedida');
    let offset = 0;
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
      listagens += 1;
      if (listagens > MAX_LISTAGENS) throw new Error('listagem_truncada');
      const { data, error } = await admin.storage.from(bucket).list(prefixo, {
        limit: PAGINA,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      });
      if (error) throw error;
      const lote = (data ?? []) as Array<{
        id?: string | null;
        name: string;
        created_at?: string | null;
        updated_at?: string | null;
      }>;
      for (const entrada of lote) {
        const caminho = prefixo ? `${prefixo}/${entrada.name}` : entrada.name;
        // Pasta: a listagem do Storage devolve `id` nulo e o objeto não existe.
        if (entrada.id === null || entrada.id === undefined) {
          await descer(caminho, profundidade + 1);
        } else {
          objetos.push({
            name: caminho,
            updated_at: entrada.updated_at ?? null,
            created_at: entrada.created_at ?? null,
          });
        }
      }
      if (lote.length < PAGINA) return;
      offset += lote.length;
    }
    throw new Error('paginacao_truncada');
  }

  await descer('', 1);
  return objetos;
}

async function carregarReferencias(admin: Cliente): Promise<Referencias> {
  const caminhos = new Set<string>();
  const pedidos = new Set<string>();

  const registrar = (valor: unknown) => {
    if (typeof valor === 'string' && valor.length > 0) caminhos.add(valor);
  };

  for (const pedido of await paginar<{ id: string }>((de, ate) =>
    admin.from('sicoob_orders').select('id').range(de, ate))) {
    pedidos.add(pedido.id);
  }

  for (const registro of await paginar<{
    final_path: string | null;
    quarantine_path: string | null;
  }>((de, ate) =>
    admin.from('sicoob_document_registry').select('final_path, quarantine_path').range(de, ate))) {
    registrar(registro.final_path);
    registrar(registro.quarantine_path);
  }

  for (const versao of await paginar<{ file_path: string | null }>((de, ate) =>
    admin.from('sicoob_order_artwork_versions').select('file_path').range(de, ate))) {
    registrar(versao.file_path);
  }

  for (const nota of await paginar<{ file_path: string | null }>((de, ate) =>
    admin.from('sicoob_order_invoices').select('file_path').range(de, ate))) {
    registrar(nota.file_path);
  }

  for (const envio of await paginar<{ delivery_photo_path: string | null }>((de, ate) =>
    admin.from('sicoob_order_shipments').select('delivery_photo_path').range(de, ate))) {
    registrar(envio.delivery_photo_path);
  }

  // O comprovante da baixa pode ser gravado como caminho dentro do cofre do
  // pedido (OrderPaymentReceiptsCard.tsx:78) e também é referência viva.
  for (const baixa of await paginar<{ receipt_url: string | null }>((de, ate) =>
    admin.from('sicoob_order_payments').select('receipt_url').range(de, ate))) {
    registrar(baixa.receipt_url);
  }

  return { caminhos, pedidos };
}

// Exportada só para o `deno test`; `Deno.serve` roda no entrypoint.
export async function tratarRequisicao(req: Request): Promise<Response> {
  return await withStructuredLogging('sicoob-document-orphans', async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'metodo_nao_permitido' }, 405);

  const denied = await requireInternalService(req);
  if (denied) return denied;

  // PLC-38: endpoint publico (verify_jwt=false) com teto por IP, igual aos
  // demais workers internos. O cron nao bate no teto; um chamador anonimo sim.
  const limitado = await guardPublicEndpoint(req, 'sicoob-document-orphans', publicEndpointBudgets.generic);
  if (limitado) return limitado;

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return json(req, { error: 'servico_nao_configurado' }, 503);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  try {
    const referencias = await carregarReferencias(admin);
    const resumo: Record<string, unknown> = {};
    let removidos = 0;

    for (const bucket of [QUARANTINE_BUCKET, FINAL_BUCKET]) {
      const objetos = await listarObjetos(admin, bucket);
      const resultado = await coletarOrfaos(
        bucket,
        objetos,
        referencias,
        (alvo, paths) => admin.storage.from(alvo).remove(paths),
      );
      removidos += resultado.removidos.length;
      resumo[bucket] = {
        objetos: objetos.length,
        removidos: resultado.removidos.length,
        preservados: resultado.preservados.length,
        fora_do_layout: resultado.foraDoLayout.length,
        falhas: resultado.falhas.length,
        amostra_removidos: resultado.removidos.slice(0, 20),
        amostra_fora_do_layout: resultado.foraDoLayout.slice(0, 20),
        amostra_falhas: resultado.falhas.slice(0, 20),
      };
    }

    return json(req, { sucesso: true, removidos, buckets: resumo, executado_em: new Date().toISOString() });
  } catch {
    // Nunca devolve detalhe ao chamador: o cron não precisa e o detalhe pode
    // citar caminhos de documentos de pedidos de cooperativas.
    console.error('[sicoob-document-orphans] falha na coleta');
    return json(req, { error: 'erro_interno' }, 500);
  }
  })(req);
}

if (import.meta.main) Deno.serve(tratarRequisicao);
