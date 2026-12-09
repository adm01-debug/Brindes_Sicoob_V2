import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// ============================================================================
// useGitHubConfigDrift — conferência e correção (via PR) de arquivos de
// configuração do repositório, pela edge `github-fix-config` (somente dev).
// `conferir` só lê o GitHub; `abrirPr` cria branch nova + PR, nunca escreve
// na branch padrão.
// ============================================================================

export type StatusArquivoConfig = 'em_dia' | 'divergente' | 'erro';

export interface ArquivoConfig {
  arquivo: string;
  status: StatusArquivoConfig;
  problemas: string[];
}

export interface ConferenciaConfig {
  repo: string;
  branch_padrao: string;
  arquivos: ArquivoConfig[];
}

export interface PrDeCorrecao {
  repo: string;
  branch: string;
  pr_url: string;
  pr_numero: number;
  arquivos: string[];
  auditoria_registrada: boolean;
}

interface CorpoDeErro {
  error?: string;
  message?: string;
}

async function mensagemDoErro(error: unknown): Promise<string> {
  const contexto = (error as { context?: Response } | null)?.context;
  if (contexto && typeof contexto.json === 'function') {
    try {
      const corpo = (await contexto.json()) as CorpoDeErro;
      if (corpo.message || corpo.error) return corpo.message ?? String(corpo.error);
    } catch {
      // corpo ilegível: cai na mensagem genérica abaixo
    }
  }
  return error instanceof Error ? error.message : 'Falha ao chamar a conferência do GitHub';
}

async function invocar<T>(action: 'check' | 'open_pr'): Promise<T> {
  const { data, error } = await supabase.functions.invoke('github-fix-config', { body: { action } });
  if (error) throw new Error(await mensagemDoErro(error));
  const corpo = data as ({ ok?: boolean } & CorpoDeErro) | null;
  if (!corpo || corpo.ok === false) throw new Error(corpo?.message ?? corpo?.error ?? 'Resposta inválida do servidor');
  return corpo as T;
}

export function useGitHubConfigDrift() {
  const conferir = useMutation<ConferenciaConfig, Error>({
    mutationFn: () => invocar<ConferenciaConfig>('check'),
  });
  const abrirPr = useMutation<PrDeCorrecao, Error>({
    mutationFn: () => invocar<PrDeCorrecao>('open_pr'),
  });
  return { conferir, abrirPr };
}
