import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, ShieldCheck, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface HardeningStatus {
  private_buckets_count: number;
  private_buckets_ok: boolean;
  /** DB-25: tabelas publicadas em supabase_realtime SEM RLS ou SEM policy de leitura. */
  sensitive_realtime_count: number;
  realtime_isolation_ok: boolean;
  /** DB-25: total de tabelas publicadas em supabase_realtime (de proposito). */
  realtime_published_count?: number;
  realtime_unprotected_tables?: string[];
  pg_trgm_in_extensions: boolean;
  cleanup_job_active: boolean;
  mfa_enforced_in_app: boolean;
}

interface CheckItem {
  label: string;
  ok: boolean;
  detail: string;
}

function hardeningChecks(status: HardeningStatus | null): CheckItem[] {
  if (!status) return [];
  return [
    { label: "Buckets privados", ok: status.private_buckets_ok, detail: `${status.private_buckets_count}/4 buckets sensíveis privados` },
    {
      // DB-25: publicar tabela protegida e o padrao desde 20261118130100 (publicacao
      // seletiva). Vermelho aqui = tabela publicada sem RLS ou sem policy de leitura
      // (exposicao real), nao a presenca de tabela sensivel publicada de proposito.
      label: "Realtime protegido",
      ok: status.realtime_isolation_ok,
      detail: status.realtime_isolation_ok
        ? `${status.realtime_published_count ?? 0} tabela(s) publicada(s), todas com RLS e policy de leitura`
        : `${status.sensitive_realtime_count} tabela(s) publicada(s) sem RLS ou sem policy de leitura${status.realtime_unprotected_tables?.length ? `: ${status.realtime_unprotected_tables.join(", ")}` : ""}`,
    },
    {
      label: "pg_trgm em schema extensions",
      ok: status.pg_trgm_in_extensions,
      detail: status.pg_trgm_in_extensions ? "Isolada de public" : "Ainda em public",
    },
    {
      // DB-32: medido em auth.mfa_factors (fator verificado em admin/dev), nao "assumido true".
      label: "MFA admin obrigatório",
      ok: status.mfa_enforced_in_app,
      detail: status.mfa_enforced_in_app
        ? "Fator MFA verificado em admin/dev"
        : "Nenhum fator MFA verificado em admin/dev",
    },
    {
      label: "Trilha de auditoria preservada",
      ok: !status.cleanup_job_active,
      detail: status.cleanup_job_active ? "cleanup-security-logs ativo: apaga registro antigo" : "Nenhuma rotina apaga a trilha",
    },
  ];
}

function HardeningCheckList({ checks, loading, hasStatus }: { checks: CheckItem[]; loading: boolean; hasStatus: boolean }) {
  if (loading && !hasStatus) return <p className="text-sm text-muted-foreground">Verificando…</p>;
  return <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{checks.map((check) => <li key={check.label} className="flex items-start gap-2 rounded-md border border-border/50 p-2.5">{check.ok ? <CheckCircle2 className="h-4 w-4 mt-0.5 text-success shrink-0" /> : <XCircle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />}<div className="min-w-0"><p className="text-sm font-medium leading-tight">{check.label}</p><p className="text-xs text-muted-foreground mt-0.5">{check.detail}</p></div></li>)}</ul>;
}

function useHardeningHealth() {
  const [status, setStatus] = useState<HardeningStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc("check_hardening_status" as never);
      if (error) throw error;
      setStatus(data as unknown as HardeningStatus);
    } catch (error) {
      toast({ title: "Erro ao verificar hardening", description: error instanceof Error ? error.message : "Erro desconhecido", variant: "destructive" });
    } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  return { status, loading, load };
}

export function HardeningHealthCard() {
  const { status, loading, load } = useHardeningHealth();

  const checks = hardeningChecks(status);

  const okCount = checks.filter((c) => c.ok).length;
  const total = checks.length;
  const allGood = (total > 0 && okCount === total);

  return (
    (<Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Saúde do Hardening
          </CardTitle>
          <CardDescription>Estado atual das defesas de plataforma</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          {status && (
            <Badge variant={allGood ? "default" : "destructive"} className="text-xs">
              {okCount}/{total}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent><HardeningCheckList checks={checks} loading={loading} hasStatus={Boolean(status)} /></CardContent>
    </Card>)
  );
}
