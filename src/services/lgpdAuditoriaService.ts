/**
 * DB-26 — trilha LGPD das consultas a dado pessoal.
 *
 * O registro é feito no servidor pela RPC `consultar_dado_pessoal`, que lê o
 * autor de `auth.uid()`: o cliente não escolhe quem aparece no log. Falha de
 * registro nunca bloqueia a consulta em si — a tela avisa, a leitura segue.
 */
import { supabase } from "@/integrations/supabase/client";

export type FinalidadeAcesso = "operacao" | "suporte" | "auditoria" | "exportacao";

export interface RegistroAcessoParams {
  recurso: string;
  registroId?: string | null;
  campos?: string[];
  /** `exportacao` quando o dado sai da tela (CSV/PDF), `suporte` em atendimento. */
  finalidade?: FinalidadeAcesso;
}

/** Campos que caracterizam dado pessoal — usado pelo chamador para declarar o que leu. */
export const CAMPOS_PESSOAIS = {
  crm_deals: ["company_name", "seller_email", "comments"],
  singulares: ["name", "email", "phone"],
} as const;

export async function registrarAcessoDadoPessoal({
  recurso,
  registroId = null,
  campos = [],
  finalidade = "operacao",
}: RegistroAcessoParams): Promise<void> {
  // Auditoria nunca derruba a operacao: erro do RPC, cliente sem `rpc`
  // (teste/mock) ou rede fora deixam apenas o rastro local no console.
  try {
    const { error } = await supabase.rpc("consultar_dado_pessoal", {
      _recurso: recurso,
      _registro_id: registroId ?? undefined,
      _campos: campos,
      _finalidade: finalidade,
    });
    if (error) {
      console.warn("[LGPD] falha ao registrar acesso a dado pessoal", {
        recurso,
        finalidade,
        erro: error.message,
      });
    }
  } catch (erro) {
    console.warn("[LGPD] auditoria indisponivel", {
      recurso,
      finalidade,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
}
