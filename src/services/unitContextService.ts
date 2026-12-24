import { supabase } from "@/integrations/supabase/client";

/**
 * SIC-015: vinculos do usuario com unidades.
 *
 * `profiles.cooperativa_id`/`pa_id` descrevem UM vinculo. Quem atende mais de um
 * PA -- ou mais de uma cooperativa -- ficava sem a segunda unidade. A colecao
 * vive em `user_unit_links` e o contexto escolhido em `user_active_unit`; as
 * policies seguem lendo `current_user_cooperativa_id()`/`current_user_pa_id()`,
 * que agora preferem o contexto ativo.
 */
export interface UnidadeVinculo {
  id: string;
  cooperativaId: string;
  cooperativaNome: string;
  paId: string | null;
  paNome: string | null;
  papel: "membro" | "gestor" | "coordenador";
}

export interface ContextoAtivo {
  cooperativaId: string;
  paId: string | null;
}

interface VinculoRow {
  id: string;
  cooperativa_id: string;
  pa_id: string | null;
  papel: string;
  cooperativas: { nome: string } | { nome: string }[] | null;
  postos_atendimento: { nome: string } | { nome: string }[] | null;
}

function primeiroNome<T extends { nome: string }>(v: T | T[] | null): string | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0]?.nome ?? null) : v.nome;
}

const PAPEIS = ["membro", "gestor", "coordenador"] as const;

export async function listarVinculosDoUsuario(): Promise<UnidadeVinculo[]> {
  const { data, error } = await supabase
    .from("user_unit_links" as never)
    .select(
      "id, cooperativa_id, pa_id, papel, cooperativas(nome), postos_atendimento(nome)",
    )
    .eq("ativo" as never, true as never)
    .order("created_at", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as unknown as VinculoRow[]).map((row) => ({
    id: row.id,
    cooperativaId: row.cooperativa_id,
    cooperativaNome: primeiroNome(row.cooperativas) ?? "Cooperativa",
    paId: row.pa_id,
    paNome: primeiroNome(row.postos_atendimento),
    papel: (PAPEIS as readonly string[]).includes(row.papel)
      ? (row.papel as UnidadeVinculo["papel"])
      : "membro",
  }));
}

export async function lerContextoAtivo(): Promise<ContextoAtivo | null> {
  const { data, error } = await supabase
    .from("user_active_unit" as never)
    .select("cooperativa_id, pa_id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as { cooperativa_id: string; pa_id: string | null };
  return { cooperativaId: row.cooperativa_id, paId: row.pa_id };
}

/**
 * A troca e decidida no servidor: `switch_active_unit` recusa cooperativa sem
 * vinculo ativo e PA que nao pertenca a cooperativa escolhida.
 */
export async function trocarContextoAtivo(
  cooperativaId: string,
  paId: string | null,
): Promise<void> {
  const { error } = await supabase.rpc("switch_active_unit" as never, {
    p_cooperativa_id: cooperativaId,
    p_pa_id: paId,
  } as never);

  if (error) throw error;
}

/** Agrupa os vinculos por cooperativa para o seletor nao repetir a cooperativa. */
export function agruparPorCooperativa(
  vinculos: UnidadeVinculo[],
): { cooperativaId: string; cooperativaNome: string; unidades: UnidadeVinculo[] }[] {
  const mapa = new Map<
    string,
    { cooperativaId: string; cooperativaNome: string; unidades: UnidadeVinculo[] }
  >();

  for (const vinculo of vinculos) {
    const grupo = mapa.get(vinculo.cooperativaId);
    if (grupo) {
      grupo.unidades.push(vinculo);
      continue;
    }
    mapa.set(vinculo.cooperativaId, {
      cooperativaId: vinculo.cooperativaId,
      cooperativaNome: vinculo.cooperativaNome,
      unidades: [vinculo],
    });
  }

  return [...mapa.values()];
}
