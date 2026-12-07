// ADM-31: motor de execucao de uma etapa do canvas "Workflows IA".
// Recebe { step, context } e responde { output } ou { error }.
import { getCorsHeaders } from '../_shared/cors.ts';
import { authenticateRequest } from '../_shared/auth.ts';
import { callAiWithFallback } from '../_shared/ai-usage.ts';
import { z } from '../_shared/zod-validate.ts';
import { rateLimiters, applyRateLimit } from '../_shared/rate-limiter.ts';
import { escapePromptField } from '../_shared/prompt-safety.ts';
import { createStructuredLogger } from '../_shared/structured-logger.ts';
import { getOrCreateRequestId } from '../_shared/request-id.ts';

const StepSchema = z.object({
  type: z.enum(['agent', 'tool', 'condition', 'output']),
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  agentModel: z.string().max(100).optional(),
  prompt: z.string().max(8000).optional(),
  config: z.record(z.unknown()).optional(),
});

const RequestSchema = z.object({
  step: StepSchema,
  context: z.record(z.unknown()).default({}),
});

/** Ferramentas com execucao real no servidor. Config desconhecida nao inventa resultado. */
const TOOL_EXECUTORS: Record<string, (config: Record<string, unknown>) => Promise<unknown>> = {
  resumo_contexto: async (config) => {
    const entradas = (config.entradas as string[] | undefined) ?? [];
    return {
      entradas,
      total: entradas.length,
      geradoEm: new Date().toISOString(),
    };
  },
  formatar_texto: async (config) => {
    const template = String(config.template ?? '');
    const campos = (config.campos as Record<string, unknown> | undefined) ?? {};
    const texto = template.replace(/\{\{(\w+)\}\}/g, (_m, chave: string) => String(campos[chave] ?? ''));
    return { texto };
  },
};

function json(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  const log = createStructuredLogger({
    fn: 'ai-workflow-step',
    requestId: getOrCreateRequestId(req),
    req,
  });
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, corsHeaders);

  try {
    const auth = await authenticateRequest(req);
    const rl = await applyRateLimit(req, rateLimiters.ai, () => auth.userId);
    if (rl) {
      const headers = new Headers(rl.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
      return new Response(rl.body, { status: rl.status, headers });
    }

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return json({ error: 'Invalid request body' }, 400, corsHeaders);
    }

    const parsed = RequestSchema.safeParse(raw);
    if (!parsed.success) {
      return json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors }, 400, corsHeaders);
    }
    const { step, context } = parsed.data;
    const config = (step.config ?? {}) as Record<string, unknown>;

    if (step.type === 'condition' || step.type === 'output') {
      return json({ output: { ...context, handledInClient: true } }, 200, corsHeaders);
    }

    if (step.type === 'tool') {
      const ferramenta = String(config.ferramenta ?? '');
      const executor = TOOL_EXECUTORS[ferramenta];
      if (!executor) {
        return json({ error: `Ferramenta sem executor no servidor: ${ferramenta || '(vazia)'}` }, 422, corsHeaders);
      }
      const output = await executor(config);
      return json({ output }, 200, corsHeaders);
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) return json({ error: 'LOVABLE_API_KEY nao configurada' }, 503, corsHeaders);

    const prompt = (step.prompt ?? step.description ?? '').trim();
    if (!prompt) return json({ error: 'Etapa de agente sem prompt' }, 422, corsHeaders);

    const contextoTexto = JSON.stringify(context).slice(0, 12000);
    const models = step.agentModel
      ? [step.agentModel, 'google/gemini-2.5-flash']
      : ['google/gemini-2.5-flash', 'openai/gpt-4o-mini'];

    const response = await callAiWithFallback({
      userId: auth.userId,
      functionName: 'ai-workflow-step',
      models,
      apiKey: LOVABLE_API_KEY,
      requestBody: {
        messages: [
          {
            role: 'system',
            content: 'Voce executa uma etapa de um fluxo de trabalho. Responda apenas com o resultado da etapa, em texto curto.',
          },
          {
            role: 'user',
            content: `Etapa: ${escapePromptField(step.name, 200)}\n\nInstrucao:\n${escapePromptField(prompt, 8000)}\n\nContexto acumulado (JSON):\n${escapePromptField(contextoTexto, 12000)}`,
          },
        ],
      },
    });

    if (!response.ok) {
      if (response.status === 429) return json({ error: 'Limite de requisicoes de IA excedido' }, 429, corsHeaders);
      if (response.status === 402) return json({ error: 'Creditos de IA esgotados' }, 402, corsHeaders);
      const detalhe = await response.text();
      console.error('[ai-workflow-step] gateway error', response.status, detalhe.slice(0, 500));
      log.error('gateway_error', { status: response.status, detalhe: detalhe.slice(0, 500) });
      return json({ error: `Provedor de IA respondeu ${response.status}` }, 502, corsHeaders);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return json({ error: 'Provedor respondeu sem conteudo' }, 502, corsHeaders);
    }

    return json({ output: { texto: content.trim() } }, 200, corsHeaders);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unauthor|jwt|token/i.test(message)) return json({ error: 'Nao autenticado' }, 401, corsHeaders);
    console.error('[ai-workflow-step] erro', message);
    log.error('request_failed', { message });
    return json({ error: 'Falha ao executar a etapa' }, 500, corsHeaders);
  }
});