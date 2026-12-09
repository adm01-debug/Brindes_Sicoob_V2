import { supabase } from "@/integrations/supabase/client";
import { createClientLogger } from "@/lib/telemetry/structuredLogger";

const log = createClientLogger("qa-seed");

/**
 * Contas que o seed QA cria (espelha `QA_USERS` em `sicoob-seed-qa/index.ts`).
 * Pré-preenche o diagnóstico de integridade de login do Pré-flight.
 */
export const QA_SEED_EMAILS = [
  "qa+gerente@sicoob.test",
  "qa+gestor@sicoob.test",
  "qa+vendedor@sicoob.test",
  "qa+admin@sicoob.test",
] as const;

/**
 * Seed QA de cenarios Sicoob.
 *
 * DB-33: antes chamava `seed_qa_scenario`, que devolvia `{status:'success'}`
 * fixo sem gravar nada ? a tela anunciava "cenario criado" sobre base vazia.
 * Agora chama a Edge `sicoob-seed-qa`, que grava de verdade em cooperativas,
 * postos_atendimento, pa_budgets, sicoob_orders/approval_requests e registra
 * `qa_runs` + `qa_run_steps`. A Edge exige papel `dev`.
 */
export interface QaSeedReport {
  runId: string;
  scenario: string;
  created: string[];
  errors: string[];
  details: string[];
}

function validarRelatorio(data: unknown, cenario: string): QaSeedReport {
  const resposta = (data ?? {}) as Partial<QaSeedReport> & { error?: string };
  if (resposta.error) {
    throw new Error(resposta.error === "qa_password_not_configured"
      ? "Senha dos usuarios QA nao configurada (SICOOB_QA_USER_PASSWORD)."
      : resposta.error);
  }
  if (!resposta.runId) throw new Error("A Edge nao registrou uma execucao de seed (qa_runs).");

  return {
    runId: resposta.runId,
    scenario: resposta.scenario ?? cenario,
    created: resposta.created ?? [],
    errors: resposta.errors ?? [],
    details: resposta.details ?? [],
  };
}

export async function runQaSeed(scenario?: string): Promise<QaSeedReport> {
  const cenario = scenario || "default";
  log.info("started", { scenario: cenario });

  try {
    const { data, error } = await supabase.functions.invoke("sicoob-seed-qa", {
      body: { scenario: cenario },
    });

    if (error) throw error;

    const relatorio = validarRelatorio(data, cenario);
    log.info("finished", { runId: relatorio.runId });
    return relatorio;
  } catch (err) {
    log.error("failed", { err });
    throw err;
  }
}

/**
 * Seed da topologia FIXA de teste Sicoob (Central > Singular > PA + um usuário
 * por nível), pela Edge `sicoob-seed`. Diferente de `sicoob-seed-qa` (usuários
 * qa+*@sicoob.test e cenários em qa_runs): esta cria usuários de ids fixos
 * (ou redefine a senha se já existirem, sem apagar contas). Exige papel `dev` e aal2.
 */
export interface FixedSeedReport {
  recreated: string[];
  updated: string[];
  failures: { email: string; error: string }[];
}

interface CorpoFixedSeed {
  error?: string;
  report?: Partial<FixedSeedReport>;
  partial_report?: Partial<FixedSeedReport>;
}

function relatorioFixo(bruto: Partial<FixedSeedReport> | undefined): FixedSeedReport {
  return {
    recreated: bruto?.recreated ?? [],
    updated: bruto?.updated ?? [],
    failures: bruto?.failures ?? [],
  };
}

async function corpoDoErro(error: unknown): Promise<CorpoFixedSeed | null> {
  const contexto = (error as { context?: Response } | null)?.context;
  if (!contexto || typeof contexto.json !== "function") return null;
  try {
    return (await contexto.json()) as CorpoFixedSeed;
  } catch {
    return null;
  }
}

function mensagemFixa(corpo: CorpoFixedSeed): string {
  if (corpo.error === "test_password_not_configured") {
    return "Senha dos usuários de teste não configurada (SICOOB_TEST_USER_PASSWORD).";
  }
  if (corpo.error === "seed_failed") {
    const parcial = relatorioFixo(corpo.partial_report);
    return `O seed fixo falhou (${parcial.failures.length} falha(s); ${parcial.recreated.length} recriado(s), ${parcial.updated.length} atualizado(s) antes de parar).`;
  }
  return corpo.error ?? "Falha ao executar o seed fixo.";
}

export async function runFixedUsersSeed(): Promise<FixedSeedReport> {
  log.info("fixed_started");
  try {
    const { data, error } = await supabase.functions.invoke("sicoob-seed", { body: {} });
    if (error) {
      const corpo = await corpoDoErro(error);
      throw new Error(corpo ? mensagemFixa(corpo) : error.message);
    }
    const corpo = (data ?? {}) as CorpoFixedSeed;
    if (corpo.error || !corpo.report) throw new Error(mensagemFixa(corpo));
    const relatorio = relatorioFixo(corpo.report);
    log.info("fixed_finished", { recreated: relatorio.recreated.length, updated: relatorio.updated.length });
    return relatorio;
  } catch (err) {
    log.error("fixed_failed", { err });
    throw err;
  }
}
