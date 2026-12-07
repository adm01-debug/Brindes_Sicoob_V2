import { useState, useCallback } from "react";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Play, Pause, Workflow, Sparkles, Save, Trash2, Loader2, ListRestart } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { STEP_TYPES } from "./workflowConstants";
import { SortableStep } from "./WorkflowStepCard";
import { WorkflowEditDialog } from "./WorkflowEditDialog";
import { useWorkflowPersistence, type StoredWorkflow } from "@/hooks/useWorkflowPersistence";

// Types
export interface WorkflowStep {
  id: string;
  name: string;
  type: "agent" | "tool" | "condition" | "output";
  description: string;
  agentModel?: string;
  prompt?: string;
  config: Record<string, unknown>;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  status: "draft" | "active" | "paused";
}
// eslint-disable-next-line complexity, max-lines-per-function -- canvas de edicao; divisao em subcomponentes fora do escopo desta recuperacao
export function WorkflowCanvas() {
  const { workflows, loading, saving, save, remove, recordRun } = useWorkflowPersistence();
  const [workflow, setWorkflow] = useState<WorkflowDefinition>(() => emptyWorkflow());
  const [editDialog, setEditDialog] = useState<WorkflowStep | null>(null);
  const [editForm, setEditForm] = useState<Partial<WorkflowStep>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setWorkflow((prev) => {
      const oldIndex = prev.steps.findIndex((s) => s.id === active.id);
      const newIndex = prev.steps.findIndex((s) => s.id === over.id);
      return { ...prev, steps: arrayMove(prev.steps, oldIndex, newIndex) };
    });
  }, []);

  const addStep = (type: WorkflowStep["type"]) => {
    const typeLabel = STEP_TYPES.find((t) => t.value === type)?.label || type;
    const newStep: WorkflowStep = {
      id: crypto.randomUUID(),
      name: `${typeLabel} ${workflow.steps.length + 1}`,
      type,
      description: "",
      agentModel: type === "agent" ? "google/gemini-2.5-flash" : undefined,
      prompt: type === "agent" ? "" : undefined,
      config: {},
    };
    setWorkflow((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
    toast.success(`Etapa "${typeLabel}" adicionada`);
  };

  const deleteStep = (id: string) => {
    setWorkflow((prev) => ({ ...prev, steps: prev.steps.filter((s) => s.id !== id) }));
  };

  const duplicateStep = (step: WorkflowStep) => {
    const newStep = { ...step, id: crypto.randomUUID(), name: `${step.name} (cópia)` };
    setWorkflow((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
    toast.success("Etapa duplicada");
  };

  const openEdit = (step: WorkflowStep) => {
    setEditForm({ ...step });
    setEditDialog(step);
  };

  const saveEdit = () => {
    if (!editDialog || !editForm) return;
    setWorkflow((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => s.id === editDialog.id ? { ...s, ...editForm } as WorkflowStep : s),
    }));
    setEditDialog(null);
    toast.success("Etapa atualizada");
  };

  const handleSave = async () => {
    const id = await save(workflow);
    if (id) toast.success("Workflow salvo");
  };

  const handleToggleStatus = async () => {
    const next: WorkflowDefinition = {
      ...workflow,
      status: workflow.status === "active" ? "paused" : "active",
    };
    setWorkflow(next);
    if (workflows.some((item) => item.id === next.id)) await save(next);
  };

  const handleRun = async () => {
    if (!workflows.some((item) => item.id === workflow.id)) {
      toast.error("Salve o workflow antes de executar");
      return;
    }
    if (workflow.steps.length === 0) {
      toast.error("Adicione ao menos uma etapa para executar");
      return;
    }
    const { aiWorkflowRunner } = await import("@/services/AiWorkflowRunner");
    const result = await aiWorkflowRunner.run(workflow);
    await recordRun(workflow.id, result.status, result);
    if (result.status === "success") toast.success("Execução concluída");
    else if (result.status === "partial") toast.warning(result.message);
    else toast.error(result.message);
  };

  const handleDelete = async () => {
    const stored = workflows.some((item) => item.id === workflow.id);
    if (!stored) {
      setWorkflow(emptyWorkflow());
      return;
    }
    const ok = await remove(workflow.id);
    if (ok) {
      toast.success("Workflow excluído");
      setWorkflow(emptyWorkflow());
    }
  };

  const loadWorkflow = (item: StoredWorkflow) => {
    setWorkflow({
      id: item.id,
      name: item.name,
      description: item.description ?? "",
      steps: (item.steps ?? []) as WorkflowStep[],
      status: item.status,
    });
  };

  const statusColor = {
    draft: "bg-muted text-muted-foreground",
    active: "bg-primary/10 text-primary",
    paused: "bg-warning/10 text-warning",
  };

  return (
    <div className="space-y-6">
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10">
                <Workflow className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <Input
                  aria-label="Nome do workflow"
                  value={workflow.name}
                  onChange={(e) => setWorkflow((p) => ({ ...p, name: e.target.value }))}
                  className="text-lg font-bold border-none p-0 h-auto focus-visible:ring-0 bg-transparent"
                />
                <Input
                  aria-label="Descrição do workflow"
                  value={workflow.description}
                  onChange={(e) => setWorkflow((p) => ({ ...p, description: e.target.value }))}
                  className="text-sm text-muted-foreground border-none p-0 h-auto focus-visible:ring-0 bg-transparent mt-0.5"
                  placeholder="Descrição do workflow..."
                />
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className={cn("text-xs", statusColor[workflow.status])}>
                {workflow.status === "draft" ? "Rascunho" : workflow.status === "active" ? "Ativo" : "Pausado"}
              </Badge>
              <Button variant="outline" size="sm" onClick={handleToggleStatus}>
                {workflow.status === "active" ? <><Pause className="h-4 w-4 mr-1" />Pausar</> : <><Play className="h-4 w-4 mr-1" />Ativar</>}
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                Salvar
              </Button>
              <Button variant="secondary" size="sm" onClick={handleRun}>
                <Play className="h-4 w-4 mr-1" />Executar
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setWorkflow(emptyWorkflow())} aria-label="Novo workflow">
                <ListRestart className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleDelete} aria-label="Excluir workflow">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {(loading || workflows.length > 0) && (
        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <h2 className="text-sm font-semibold">Workflows salvos</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : (
              workflows.map((item) => (
                <Button
                  key={item.id}
                  variant={item.id === workflow.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => loadWorkflow(item)}
                  className="max-w-[240px] truncate"
                >
                  {item.name}
                </Button>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-medium text-muted-foreground mr-1">Adicionar:</span>
        {STEP_TYPES.map((type) => {
          const Icon = type.icon;
          return (
            <Button
              key={type.value}
              variant="outline"
              size="sm"
              onClick={() => addStep(type.value as WorkflowStep["type"])}
              className={cn("gap-1.5", type.border, "hover:bg-muted/50")}
            >
              <Icon className={cn("h-4 w-4", type.color)} />
              {type.label}
            </Button>
          );
        })}
      </div>

      <Card className="border-border/50 min-h-[300px]">
        <CardContent className="p-6">
          {workflow.steps.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="p-4 rounded-full bg-muted/50 mb-4">
                <Sparkles className="h-10 w-10 text-muted-foreground" />
              </div>
              <h3 className="font-display text-lg font-semibold text-muted-foreground">Canvas vazio</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                Adicione etapas para criar seu fluxo de orquestração multiagente. Arraste para reordenar.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => addStep("agent")}>
                <Plus className="h-4 w-4 mr-1" />Adicionar primeira etapa
              </Button>
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={workflow.steps.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-8">
                  {workflow.steps.map((step, index) => (
                    <SortableStep
                      key={step.id}
                      step={step}
                      index={index}
                      totalSteps={workflow.steps.length}
                      onEdit={openEdit}
                      onDelete={deleteStep}
                      onDuplicate={duplicateStep}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </CardContent>
      </Card>

      {workflow.steps.length > 0 && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{workflow.steps.length} etapa{workflow.steps.length > 1 ? "s" : ""}</span>
          <span>•</span>
          <span>{workflow.steps.filter((s) => s.type === "agent").length} agente(s)</span>
          <span>•</span>
          <span>{workflow.steps.filter((s) => s.type === "tool").length} ferramenta(s)</span>
        </div>
      )}

      <WorkflowEditDialog
        step={editDialog}
        form={editForm}
        onFormChange={setEditForm}
        onSave={saveEdit}
        onClose={() => setEditDialog(null)}
      />
    </div>
  );
}

function emptyWorkflow(): WorkflowDefinition {
  return {
    id: crypto.randomUUID(),
    name: "Novo Workflow",
    description: "Orquestração multiagente",
    steps: [],
    status: "draft",
  };
}