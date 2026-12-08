/**
 * ADM-31: executor das etapas do canvas "Workflows IA".
 *
 * O canvas nunca teve motor: "Ativar" trocava um badge e nada rodava. Aqui as
 * etapas sao executadas em ordem, com contrato explicito por tipo:
 *  - condition: avalia `config.expression` contra o contexto acumulado;
 *  - agent: chama a edge `ai-workflow-step`, que fala com o provedor de IA;
 *  - tool: chama a edge com a ferramenta configurada;
 *  - output: consolida o contexto no resultado final.
 * Falha de etapa nao derruba o fluxo inteiro: o resultado vem como `partial`
 * com a lista de etapas que falharam.
 */
import { supabase } from "@/integrations/supabase/client";
import type { WorkflowDefinition, WorkflowStep } from "@/components/workflows/WorkflowCanvas";

export interface WorkflowStepResult {
  stepId: string;
  name: string;
  type: WorkflowStep["type"];
  status: "success" | "skipped" | "error";
  output?: unknown;
  error?: string;
  durationMs: number;
}

export interface WorkflowRunResult {
  status: "success" | "partial" | "error";
  message: string;
  steps: WorkflowStepResult[];
  startedAt: string;
  finishedAt: string;
}

type Context = Record<string, unknown>;

// eslint-disable-next-line complexity -- tabela de operadores comparativos; cada case e uma linha
function evaluateCondition(expression: string | undefined, context: Context): boolean {
  const raw = (expression ?? "").trim();
  if (!raw) return true;
  // Aceita apenas caminho + comparacao literal: "contexto.chave == valor".
  const match = raw.match(/^([a-zA-Z0-9_.]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
  if (!match) return true;
  const path = String(match[1] ?? "");
  const operator = String(match[2] ?? "");
  const literalRaw = String(match[3] ?? "");
  const actual = path
    .split(".")
    .filter((part) => part !== "context")
    .reduce<unknown>((acc, part) => (acc && typeof acc === "object" ? (acc as Context)[part] : undefined), context);
  const literal = literalRaw.replace(/^['"]|['"]$/g, "");
  const asNumber = Number(literal);
  const numeric = Number.isFinite(asNumber) && typeof actual === "number";
  const left = numeric ? (actual as number) : String(actual ?? "");
  const right = numeric ? asNumber : literal;
  switch (operator) {
    case "==": return left === right;
    case "!=": return left !== right;
    case ">": return numeric && (left as number) > (right as number);
    case "<": return numeric && (left as number) < (right as number);
    case ">=": return numeric && (left as number) >= (right as number);
    case "<=": return numeric && (left as number) <= (right as number);
    default: return true;
  }
}

async function callStepEdge(step: WorkflowStep, context: Context): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke("ai-workflow-step", {
    body: {
      step: {
        type: step.type,
        name: step.name,
        description: step.description,
        agentModel: step.agentModel,
        prompt: step.prompt,
        config: step.config,
      },
      context,
    },
  });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && "error" in data && data.error) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data;
}

export const aiWorkflowRunner = {
  // eslint-disable-next-line complexity, sonarjs/cognitive-complexity, max-lines-per-function -- orquestra as 4 etapas com contrato explicito
  async run(workflow: WorkflowDefinition): Promise<WorkflowRunResult> {
    const startedAt = new Date().toISOString();
    const steps: WorkflowStepResult[] = [];
    const context: Context = { workflow: workflow.name };

    for (const step of workflow.steps) {
      const started = performance.now();
      try {
        if (step.type === "condition") {
          const passed = evaluateCondition(step.config?.expression as string | undefined, context);
          steps.push({
            stepId: step.id,
            name: step.name,
            type: step.type,
            status: passed ? "success" : "skipped",
            output: { passed },
            durationMs: Math.round(performance.now() - started),
          });
          if (!passed) break;
          continue;
        }

        if (step.type === "output") {
          steps.push({
            stepId: step.id,
            name: step.name,
            type: step.type,
            status: "success",
            output: { ...context },
            durationMs: Math.round(performance.now() - started),
          });
          continue;
        }

        const output = await callStepEdge(step, context);
        context[step.id] = output;
        steps.push({
          stepId: step.id,
          name: step.name,
          type: step.type,
          status: "success",
          output,
          durationMs: Math.round(performance.now() - started),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        steps.push({
          stepId: step.id,
          name: step.name,
          type: step.type,
          status: "error",
          error: message,
          durationMs: Math.round(performance.now() - started),
        });
        if (step.type === "agent") break;
      }
    }

    const failed = steps.filter((item) => item.status === "error");
    const status: WorkflowRunResult["status"] = failed.length === 0
      ? "success"
      : failed.length === steps.length
        ? "error"
        : "partial";
    const message = failed.length === 0
      ? `${steps.length} etapa(s) executada(s)`
      : `${failed.length} etapa(s) falharam: ${failed.map((item) => item.name).join(", ")}`;

    return { status, message, steps, startedAt, finishedAt: new Date().toISOString() };
  },
};