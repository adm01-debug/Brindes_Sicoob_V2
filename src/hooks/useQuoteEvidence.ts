/**
 * useQuoteEvidence — estado da chave HMAC que assina a evidência de aceite da
 * aprovação pública (DB-12).
 *
 * A chave vive no Vault e a tabela `quote_approval_evidence_keys` guarda só o nome
 * do segredo. `verificar_evidencia_aprovacao()` devolve idade, validade do segredo e
 * uso recente; `rotate_quote_approval_evidence_key(..., 'manual')` ativa uma versão
 * já preparada no Vault. A rotação automática é feita por cron e não depende desta tela.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export const PADRAO_CHAVE_EVIDENCIA = /^quote_approval_evidence_hmac_v[0-9]+$/;

export interface ChaveEvidenciaAtiva {
  id: string;
  vault_secret_name: string;
  ativada_em: string;
  dias_ativa: number;
  segredo_existe: boolean;
  segredo_valido: boolean;
  vence_em_dias: number;
}

export interface EvidenciaAprovacao {
  gerado_em: string;
  chave_ativa: ChaveEvidenciaAtiva | null;
  ultima_rotacao_em: string | null;
  respostas_assinadas: number;
  ultima_resposta_assinada_em: string | null;
  limite_rotacao_dias: number;
  precisa_rotacionar: boolean;
}

function normalizar(payload: Json): EvidenciaAprovacao {
  const bruto = (payload ?? {}) as Partial<EvidenciaAprovacao>;
  return {
    gerado_em: bruto.gerado_em ?? new Date().toISOString(),
    chave_ativa: bruto.chave_ativa ?? null,
    ultima_rotacao_em: bruto.ultima_rotacao_em ?? null,
    respostas_assinadas: bruto.respostas_assinadas ?? 0,
    ultima_resposta_assinada_em: bruto.ultima_resposta_assinada_em ?? null,
    limite_rotacao_dias: bruto.limite_rotacao_dias ?? 180,
    precisa_rotacionar: bruto.precisa_rotacionar ?? true,
  };
}

export function useEvidenciaAprovacao() {
  return useQuery({
    queryKey: ["quote-evidence", "status"],
    queryFn: async (): Promise<EvidenciaAprovacao> => {
      const { data, error } = await supabase.rpc("verificar_evidencia_aprovacao");
      if (error) throw new Error(error.message);
      return normalizar(data as Json);
    },
    staleTime: 30_000,
  });
}

export function useRotacionarChaveEvidencia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nomeDaVersao: string): Promise<string> => {
      const { data, error } = await supabase.rpc("rotate_quote_approval_evidence_key", {
        p_vault_secret_name: nomeDaVersao,
        p_origem: "manual",
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["quote-evidence"] });
    },
  });
}

export function validarNomeDaVersao(nome: string): string | null {
  const limpo = nome.trim();
  if (!limpo) return "Informe o nome do segredo criado no Vault.";
  if (!PADRAO_CHAVE_EVIDENCIA.test(limpo)) {
    return "Use o padrão quote_approval_evidence_hmac_vN, por exemplo quote_approval_evidence_hmac_v2.";
  }
  return null;
}
