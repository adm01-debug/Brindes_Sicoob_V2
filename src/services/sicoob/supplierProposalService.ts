import { supabase } from '@/integrations/supabase/client';

/**
 * PLC-60 — cotacoes institucionais.
 *
 * A cooperativa precisa comprovar concorrencia de precos. Cada proposta de
 * fornecedor e versionada e comparavel nos mesmos campos; contratar com um
 * unico fornecedor exige excecao registrada com justificativa e autoridade.
 *
 * As tabelas sao novas: `types.ts` (gerado) ainda nao as conhece, entao as
 * chamadas usam a mesma fachada `as never` usada em `supportTicketsService`.
 */

export type CategoriaMotivo =
  | 'fornecedor_exclusivo'
  | 'prazo_improrrogavel'
  | 'emergencia'
  | 'contrato_vigente'
  | 'outro';

export interface SupplierProposal {
  id: string;
  quote_id: string;
  cooperativa_id: string | null;
  fornecedor_id: string | null;
  fornecedor_nome: string;
  versao: number;
  quantidade: number;
  valor_unitario: number;
  tributos: number;
  frete: number;
  total_geral: number;
  validade: string | null;
  prazo_entrega_dias: number | null;
  observacoes: string | null;
  anexo_path: string | null;
  autor_id: string | null;
  created_at: string;
}

export interface SupplierProposalInput {
  quote_id: string;
  cooperativa_id?: string | null;
  fornecedor_id?: string | null;
  fornecedor_nome: string;
  quantidade: number;
  valor_unitario: number;
  tributos?: number;
  frete?: number;
  validade?: string | null;
  prazo_entrega_dias?: number | null;
  observacoes?: string | null;
  anexo_path?: string | null;
}

export interface SingleSupplierException {
  id: string;
  quote_id: string;
  cooperativa_id: string | null;
  fornecedor_nome: string;
  justificativa: string;
  categoria_motivo: CategoriaMotivo;
  autorizado_por: string;
  autorizado_por_nome: string | null;
  autorizado_em: string;
  revoked_at: string | null;
}

export interface CompetitionStatus {
  propostas_distintas: number;
  minimo_esperado: number;
  tem_excecao: boolean;
  conforme: boolean;
}

export const MINIMO_DE_PROPOSTAS = 2;

/** Total comparavel: quantidade x unitario + tributos + frete. */
export function totalDaProposta(proposta: {
  quantidade: number;
  valor_unitario: number;
  tributos?: number | null;
  frete?: number | null;
}): number {
  const bruto =
    proposta.quantidade * proposta.valor_unitario +
    (proposta.tributos ?? 0) +
    (proposta.frete ?? 0);
  return Math.round(bruto * 100) / 100;
}

/** Ultima versao de cada fornecedor — e o que a comparacao deve mostrar. */
export function ultimaVersaoPorFornecedor(propostas: SupplierProposal[]): SupplierProposal[] {
  const porFornecedor = new Map<string, SupplierProposal>();
  for (const p of propostas) {
    const atual = porFornecedor.get(p.fornecedor_nome);
    if (!atual || p.versao > atual.versao) porFornecedor.set(p.fornecedor_nome, p);
  }
  return [...porFornecedor.values()];
}

/** Ordena da proposta mais barata para a mais cara (empate: menor prazo). */
export function ordenarPorTotal(propostas: SupplierProposal[]): SupplierProposal[] {
  return [...propostas].sort((a, b) => {
    if (a.total_geral !== b.total_geral) return a.total_geral - b.total_geral;
    return (a.prazo_entrega_dias ?? Infinity) - (b.prazo_entrega_dias ?? Infinity);
  });
}

export async function listarPropostas(quoteId: string): Promise<SupplierProposal[]> {
  const { data, error } = await supabase
    .from('sicoob_supplier_proposals' as never)
    .select('*' as never)
    .eq('quote_id' as never, quoteId as never)
    .order('fornecedor_nome' as never, { ascending: true } as never)
    .order('versao' as never, { ascending: false } as never);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as SupplierProposal[];
}

export async function proximaVersao(quoteId: string, fornecedorNome: string): Promise<number> {
  const { data, error } = await supabase
    .from('sicoob_supplier_proposals' as never)
    .select('versao' as never)
    .eq('quote_id' as never, quoteId as never)
    .eq('fornecedor_nome' as never, fornecedorNome as never)
    .order('versao' as never, { ascending: false } as never)
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const ultima = (data as unknown as { versao?: number } | null)?.versao;
  return (ultima ?? 0) + 1;
}

export async function criarProposta(input: SupplierProposalInput): Promise<SupplierProposal> {
  const versao = await proximaVersao(input.quote_id, input.fornecedor_nome);
  const { data, error } = await supabase
    .from('sicoob_supplier_proposals' as never)
    .insert({ ...input, versao } as never)
    .select('*' as never)
    .single();

  if (error) throw new Error(error.message);
  return data as unknown as SupplierProposal;
}

export async function excluirProposta(id: string): Promise<void> {
  const { error } = await supabase
    .from('sicoob_supplier_proposals' as never)
    .delete()
    .eq('id' as never, id as never);

  if (error) throw new Error(error.message);
}

export async function lerExcecaoAtiva(quoteId: string): Promise<SingleSupplierException | null> {
  const { data, error } = await supabase
    .from('sicoob_single_supplier_exceptions' as never)
    .select('*' as never)
    .eq('quote_id' as never, quoteId as never)
    .is('revoked_at' as never, null as never)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as SingleSupplierException) ?? null;
}

export async function registrarExcecao(input: {
  quote_id: string;
  cooperativa_id?: string | null;
  fornecedor_id?: string | null;
  fornecedor_nome: string;
  justificativa: string;
  categoria_motivo: CategoriaMotivo;
  autorizado_por: string;
  autorizado_por_nome?: string | null;
}): Promise<SingleSupplierException> {
  if (input.justificativa.trim().length < 30) {
    throw new Error('A justificativa da excecao precisa de pelo menos 30 caracteres.');
  }

  const { data, error } = await supabase
    .from('sicoob_single_supplier_exceptions' as never)
    .insert(input as never)
    .select('*' as never)
    .single();

  if (error) throw new Error(error.message);
  return data as unknown as SingleSupplierException;
}

export async function revogarExcecao(id: string, por: string): Promise<void> {
  const { error } = await supabase
    .from('sicoob_single_supplier_exceptions' as never)
    .update({ revoked_at: new Date().toISOString(), revoked_por: por } as never)
    .eq('id' as never, id as never);

  if (error) throw new Error(error.message);
}

export async function lerStatusConcorrencia(quoteId: string): Promise<CompetitionStatus> {
  const { data, error } = await supabase.rpc(
    'sicoob_quote_competition_status' as never,
    { p_quote_id: quoteId } as never,
  );

  if (error) throw new Error(error.message);
  const linha = Array.isArray(data) ? data[0] : data;
  const status = linha as unknown as CompetitionStatus | undefined;
  return (
    status ?? {
      propostas_distintas: 0,
      minimo_esperado: MINIMO_DE_PROPOSTAS,
      tem_excecao: false,
      conforme: false,
    }
  );
}
