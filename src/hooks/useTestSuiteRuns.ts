/**
 * useTestSuiteRuns — histórico das execuções de suítes não funcionais
 * (teste de carga, fuzzing, simulação de webhook) gravadas em `test_suites_runs`.
 * Leitura só para quem enxerga telemetria (RLS); a escrita é pela RPC
 * `registrar_test_suite_run`, nunca do navegador.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export const TEST_SUITE_TYPES = ["load-test", "fuzzing", "webhook-sim"] as const;
export type TestSuiteType = (typeof TEST_SUITE_TYPES)[number];

export const TEST_SUITE_TYPE_LABELS: Record<TestSuiteType, string> = {
  "load-test": "Teste de carga",
  fuzzing: "Fuzzing",
  "webhook-sim": "Simulação de webhook",
};

export type TestSuitePeriod = "7d" | "30d" | "90d" | "all";

const PERIOD_DAYS: Record<Exclude<TestSuitePeriod, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };

export interface TestSuiteRun {
  id: string;
  test_type: string;
  results: Json;
  metadata: Json | null;
  executed_at: string | null;
}

export interface TestSuiteRunSummary {
  passed: boolean | null;
  p95Ms: number | null;
  errorRate: number | null;
  gitSha: string | null;
}

function asObject(value: Json | null | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/** Extrai os campos de resumo; tipos de suíte sem esse campo voltam `null` (a tela mostra "—"). */
export function summarizeTestSuiteRun(run: Pick<TestSuiteRun, "results" | "metadata">): TestSuiteRunSummary {
  const results = asObject(run.results);
  const metadata = asObject(run.metadata);
  const num = (v: Json | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    passed: typeof results.passed === "boolean" ? results.passed : null,
    p95Ms: num(results.p95_ms),
    errorRate: num(results.error_rate),
    gitSha: typeof metadata.git_sha === "string" && metadata.git_sha ? metadata.git_sha : null,
  };
}

interface UseTestSuiteRunsOptions {
  page?: number;
  pageSize?: number;
  testType?: TestSuiteType | null;
  period?: TestSuitePeriod;
}

export function useTestSuiteRuns(options: UseTestSuiteRunsOptions = {}) {
  const { page = 1, pageSize = 25, testType = null, period = "all" } = options;

  return useQuery({
    queryKey: ["test-suites-runs", page, pageSize, testType, period],
    queryFn: async () => {
      let query = supabase
        .from("test_suites_runs")
        .select("id, test_type, results, metadata, executed_at", { count: "exact" })
        .order("executed_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (testType) query = query.eq("test_type", testType);
      if (period !== "all") {
        const desde = new Date(Date.now() - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte("executed_at", desde);
      }

      const { data, error, count } = await query;
      if (error) throw error;

      const totalCount = count ?? 0;
      return {
        runs: (data ?? []) as TestSuiteRun[],
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      };
    },
  });
}
