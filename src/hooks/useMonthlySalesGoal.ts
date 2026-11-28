import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Meta mensal de vendas, persistida em `admin_settings` na chave
 * `monthly_sales_goal` como `{ amount: number }`.
 *
 * Antes deste hook o valor era escrito por ninguém: o `GoalTracker` caía
 * sempre no fallback de R$ 100.000 e a diretoria não tinha como definir a meta
 * pelo portal.
 */
const SETTING_KEY = "monthly_sales_goal";
export const DEFAULT_MONTHLY_GOAL = 100_000;

export function parseGoalAmount(value: unknown): number | null {
  const amount =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as { amount?: unknown }).amount
      : undefined;
  return typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function useMonthlySalesGoal() {
  const queryClient = useQueryClient();
  const [goal, setGoal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("admin_settings")
        .select("value")
        .eq("key", SETTING_KEY)
        .maybeSingle();
      if (cancelled) return;
      setGoal(parseGoalAmount(data?.value));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(
    async (amount: number) => {
      if (!Number.isFinite(amount) || amount <= 0) {
        toast.error("Informe uma meta maior que zero.");
        return false;
      }
      setSaving(true);
      try {
        const { error } = await supabase
          .from("admin_settings")
          .upsert({ key: SETTING_KEY, value: { amount } }, { onConflict: "key" });
        if (error) {
          toast.error("Não foi possível salvar a meta", { description: error.message });
          return false;
        }
        setGoal(amount);
        await queryClient.invalidateQueries({ queryKey: ["admin_goal_tracker"] });
        toast.success("Meta mensal atualizada", {
          description: `Acompanhamento passa a considerar R$ ${amount.toLocaleString("pt-BR")}.`,
        });
        return true;
      } finally {
        setSaving(false);
      }
    },
    [queryClient],
  );

  return { goal, effectiveGoal: goal ?? DEFAULT_MONTHLY_GOAL, configured: goal !== null, loading, saving, save };
}
