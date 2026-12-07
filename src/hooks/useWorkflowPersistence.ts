import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";
import type { WorkflowDefinition } from "@/components/workflows/WorkflowCanvas";

export interface StoredWorkflow {
  id: string;
  name: string;
  description: string | null;
  steps: WorkflowDefinition["steps"];
  status: WorkflowDefinition["status"];
  updated_at: string;
}

/** ADM-31: o canvas "Workflows IA" era só memoria; aqui fica a persistencia. */
export function useWorkflowPersistence() {
  const { user } = useAuth();
  const [workflows, setWorkflows] = useState<StoredWorkflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setWorkflows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("ai_workflows")
      .select("id, name, description, steps, status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(50);
    setLoading(false);
    if (error) {
      toast.error("Nao foi possivel carregar os workflows: " + error.message);
      return;
    }
    setWorkflows((data ?? []) as unknown as StoredWorkflow[]);
  }, [user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = useCallback(
    async (workflow: WorkflowDefinition): Promise<string | null> => {
      if (!user?.id) {
        toast.error("Entre na conta para salvar o workflow");
        return null;
      }
      setSaving(true);
      const isStored = workflows.some((item) => item.id === workflow.id);
      const payload = {
        name: workflow.name.trim() || "Workflow sem nome",
        description: workflow.description ?? "",
        steps: workflow.steps as unknown as Json,
        status: workflow.status,
        updated_at: new Date().toISOString(),
      };
      const { data, error } = isStored
        ? await supabase.from("ai_workflows").update(payload).eq("id", workflow.id).select("id").single()
        : await supabase
            .from("ai_workflows")
            .insert({ ...payload, id: workflow.id, owner_id: user.id })
            .select("id")
            .single();
      setSaving(false);
      if (error) {
        toast.error("Falha ao salvar o workflow: " + error.message);
        return null;
      }
      await refresh();
      return data?.id ?? null;
    },
    [refresh, user?.id, workflows],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("ai_workflows").delete().eq("id", id);
      if (error) {
        toast.error("Falha ao excluir: " + error.message);
        return false;
      }
      await refresh();
      return true;
    },
    [refresh],
  );

  const recordRun = useCallback(async (id: string, status: "success" | "error" | "partial", summary?: unknown) => {
    const { error } = await supabase.rpc("record_ai_workflow_run", {
      p_workflow_id: id,
      p_run_status: status,
      p_summary: (summary ?? null) as unknown as Json,
    });
    if (error) toast.error("Falha ao registrar a execucao: " + error.message);
    await refresh();
  }, [refresh]);

  return { workflows, loading, saving, refresh, save, remove, recordRun };
}