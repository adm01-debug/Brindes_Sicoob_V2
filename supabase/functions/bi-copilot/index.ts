import { getCorsHeaders } from "../_shared/cors.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { rateLimiters, applyRateLimit } from "../_shared/rate-limiter.ts";
import { callAiWithTracking, QuotaExceededError } from "../_shared/ai-usage.ts";
/**
 * Edge function `bi-copilot` — responde perguntas do vendedor sobre um cliente
 * com base no contexto BI (score, sazonalidade, afinidade, tendências, benchmarks).
 *
 * Chama Lovable AI Gateway (gemini-2.5-flash) — nada de credencial extra.
 */
// deno-lint-ignore-file no-explicit-any

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const MODEL = "google/gemini-2.5-flash";

interface RequestBody {
  question: string;
  context: Record<string, any>;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: getCorsHeaders(req) });
  }

  const corsHeaders = getCorsHeaders(req);

  try {
    // Auth guard: exige usuário autenticado (evita abuso/custo de chamadas pagas)
    const auth = await authenticateRequest(req);

    // Rate limit: 20 req/min por usuário
    const rl = await applyRateLimit(req, rateLimiters.ai, () => auth.userId);
    if (rl) {
      const headers = new Headers(rl.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
      return new Response(rl.body, { status: rl.status, headers });
    }

    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY ausente — habilite Lovable AI." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let body: RequestBody;
    try {
      body = (await req.json()) as RequestBody;
    } catch {
      return new Response(JSON.stringify({ error: "Corpo da requisição inválido." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!body.question || body.question.length > 500) {
      return new Response(JSON.stringify({ error: "Pergunta inválida." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = `Você é um copiloto de Business Intelligence comercial para vendedores B2B de brindes corporativos.
Você analisa dados reais de UM cliente específico e responde perguntas estratégicas com clareza, brevidade e ação.

REGRAS:
- Responda em português brasileiro, tom consultivo direto.
- Máximo 4 frases curtas. Sem listas longas.
- Sempre baseie a resposta nos dados do CONTEXTO. Se faltar dado, diga "não tenho esse dado, mas posso dizer que...".
- Termine com uma SUGESTÃO DE AÇÃO acionável (ligar, enviar amostra, agendar, etc.).
- Use números reais do contexto. Não invente.
- Se o contexto trouxer isMock=true, diga explicitamente que aquele dado é de demonstração antes de qualquer conclusão — nunca apresente como histórico do cliente.
- Não use jargão; fale como vendedor sênior orientando colega.

CONTEXTO DO CLIENTE:
${JSON.stringify(body.context, null, 2)}`;

    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...(body.history ?? []).map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: body.question },
    ];

    let aiResponse: Response;
    try {
      aiResponse = await callAiWithTracking({
        userId: auth.userId,
        functionName: "bi-copilot",
        model: MODEL,
        apiKey: LOVABLE_API_KEY,
        requestBody: {
          messages,
          temperature: 0.4,
          max_tokens: 400,
        },
      });
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        return new Response(JSON.stringify({ error: "quota_exceeded" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw error;
    }

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errText);
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Muitas requisições. Tente em instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos esgotados — adicione fundos no Lovable AI." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "Erro no provedor de IA." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResponse.json();
    const answer = data?.choices?.[0]?.message?.content?.trim() ?? "Não consegui formular resposta.";

    return new Response(JSON.stringify({ answer }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    // Erros de autenticação (401/403) já vêm formatados
    if (e && typeof e === "object" && "status" in e) {
      return authErrorResponse(e, corsHeaders);
    }
    console.error("bi-copilot error:", e);
    return new Response(JSON.stringify({ error: "erro_interno" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
