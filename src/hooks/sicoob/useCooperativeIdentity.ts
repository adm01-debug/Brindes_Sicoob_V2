import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * SIC-005: identidade visual da cooperativa do usuário logado.
 *
 * `cooperativas` guarda o cadastro da Central/Singular (nome, codigo, cidade,
 * uf, tema de catalogo) e `profiles.cooperativa_id` liga o usuario a ela. Ate
 * aqui nada lia esse vinculo para a interface, entao uma segunda cooperativa
 * via a mesma marca do portal.
 *
 * `sicoob_temas` NAO e identidade visual: e segmentacao de catalogo
 * ("Agro & Campo", "Praia & Verao"). Por isso o tema vai para a tela como
 * rotulo de contexto, e a marca usa nome/codigo/localidade, que sao o que a
 * cooperativa efetivamente tem cadastrado.
 */
export interface CooperativeIdentity {
  id: string;
  nome: string;
  codigo: string | null;
  cidade: string | null;
  uf: string | null;
  temaNome: string | null;
  /** SIC-005: marca da Central a que a Singular pertence (`sicoob_centrais`). */
  centralNome: string | null;
  centralCor: string | null;
  centralLogoUrl: string | null;
}

interface CooperativaRow {
  id: string;
  nome: string;
  codigo: string | null;
  cidade: string | null;
  uf: string | null;
  sicoob_tema_id: string | null;
  central_id: string | null;
}

interface CentralRow {
  id: string;
  name: string;
  primary_color: string | null;
  logo_url: string | null;
}

async function fetchCooperativa(id: string): Promise<CooperativaRow | null> {
  const { data, error } = await supabase
    .from("cooperativas")
    .select("id, nome, codigo, cidade, uf, sicoob_tema_id, central_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as CooperativaRow | null) ?? null;
}

async function fetchCentral(id: string): Promise<CentralRow | null> {
  const { data, error } = await supabase
    .from("sicoob_centrais")
    .select("id, name, primary_color, logo_url")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as CentralRow | null) ?? null;
}

async function fetchTemaNome(id: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("sicoob_temas")
    .select("name")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}

export function useCooperativeIdentity() {
  const { cooperativaId } = useAuth();

  const query = useQuery({
    queryKey: ["cooperative_identity", cooperativaId],
    enabled: Boolean(cooperativaId),
    staleTime: 10 * 60 * 1000,
    queryFn: () => fetchCooperativa(cooperativaId as string),
  });

  const temaId = query.data?.sicoob_tema_id ?? null;
  const centralId = query.data?.central_id ?? null;

  const centralQuery = useQuery({
    queryKey: ["cooperative_central", centralId],
    enabled: Boolean(centralId),
    staleTime: 30 * 60 * 1000,
    queryFn: () => fetchCentral(centralId as string),
  });

  const temaQuery = useQuery({
    queryKey: ["cooperative_theme_name", temaId],
    enabled: Boolean(temaId),
    staleTime: 30 * 60 * 1000,
    queryFn: () => fetchTemaNome(temaId as string),
  });

  const identity = montarIdentidade(query.data, temaQuery.data, centralQuery.data);

  return {
    identity,
    isLoading: Boolean(cooperativaId) && query.isLoading,
    error: query.error as Error | null,
  };
}
/** SIC-005: junta a cooperativa, o rotulo do tema de catalogo e a marca da Central. */
function montarIdentidade(
  cooperativa: CooperativaRow | null | undefined,
  temaNome: string | null | undefined,
  central: CentralRow | null | undefined,
): CooperativeIdentity | null {
  if (!cooperativa) return null;
  return {
    id: cooperativa.id,
    nome: cooperativa.nome,
    codigo: cooperativa.codigo,
    cidade: cooperativa.cidade,
    uf: cooperativa.uf,
    temaNome: temaNome ?? null,
    centralNome: central?.name ?? null,
    centralCor: central?.primary_color ?? null,
    centralLogoUrl: central?.logo_url ?? null,
  };
}
