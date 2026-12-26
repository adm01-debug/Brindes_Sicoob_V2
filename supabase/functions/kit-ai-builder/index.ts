// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { authenticateRequest } from '../_shared/auth.ts';
import { callAiWithTracking, QuotaExceededError } from '../_shared/ai-usage.ts';
import { escapePromptDataBlock } from '../_shared/prompt-safety.ts';
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { contractResponseHeaders, parseContractBody } from '../_shared/contract-envelope.ts';
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from '../_shared/edge-contracts.ts';
import { z } from '../_shared/zod-validate.ts';
// ============================================================
// EDGE FUNCTION: kit-ai-builder
// Recebe um prompt natural e devolve uma sugestão estruturada de kit
// (box keywords, item keywords, kit_type, justificativa).
// Usa Lovable AI Gateway com tool-calling para JSON estrito.
// ============================================================

interface RequestBody {
  prompt?: string;
}

Deno.serve(withStructuredLogging("kit-ai-builder", async (req: Request) => {
  if (req.method === 'OPTIONS') {

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "kit-ai-builder", publicEndpointBudgets.generic);
  if (limitado) return limitado;
    return new Response(null, { headers: getCorsHeaders(req) });
  }

  const corsHeaders = getCorsHeaders(req);

  try {
    const auth = await authenticateRequest(req);

    // Contrato depois do authenticateRequest: validar antes entregaria a forma
    // do corpo a quem nem está autenticado.
    const contrato = await parseContractBody<RequestBody>(
      req,
      z,
      EDGE_CONTRACTS['kit-ai-builder'],
      {
        corsHeaders,
        // Corpo vazio era tolerado pelo `.catch(() => ({}))` e caía na mesma
        // recusa de prompt ausente — a v1 devolve esse mesmo texto.
        allowEmptyBody: true,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES['kit-ai-builder'],
      },
    );
    if (!contrato.ok) return contrato.response;
    const prompt = (contrato.data.prompt ?? '').trim();
    if (!prompt || prompt.length < 6 || prompt.length > 2000) {
      return new Response(JSON.stringify({ error: 'prompt inválido (6–2000 chars)' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: 'LOVABLE_API_KEY não configurado' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = `Você é especialista em montagem de kits corporativos de brindes promocionais brasileiros.
Receba a descrição do cliente e devolva sugestões objetivas de:
- kit_type: "montado" (caixa premium), "original" (embalagem do fornecedor) ou "simples" (sem caixa especial).
- box_keywords: até 4 palavras-chave para busca da caixa (ex.: "premium", "kraft", "térmica").
- item_keywords: 3 a 6 categorias/produtos sugeridos (ex.: "garrafa térmica", "caderno", "caneta metal").
- target_price_brl: faixa de preço/kit estimada em reais (mínimo, máximo).
- narrative: 1 frase vendedora explicando o conceito.
Use português do Brasil. Seja conciso e prático.`;

    let aiRes: Response;
    try {
      aiRes = await callAiWithTracking({
        userId: auth.userId,
        functionName: 'kit-ai-builder',
        model: 'google/gemini-2.5-flash',
        apiKey: LOVABLE_API_KEY,
        requestBody: {
          messages: [
            { role: 'system', content: systemPrompt },
            // prompt vem do corpo da requisição (body.prompt), digitado pelo usuário:
            // escapado para não injetar instrução no prompt do modelo (tamanho já validado acima)
            { role: 'user', content: escapePromptDataBlock(prompt, 2000) },
          ],
          tools: [
            {
              type: 'function',
              function: {
                name: 'suggest_kit',
                description: 'Devolve sugestão estruturada de kit',
                parameters: {
                  type: 'object',
                  properties: {
                    kit_type: { type: 'string', enum: ['montado', 'original', 'simples'] },
                    box_keywords: { type: 'array', items: { type: 'string' }, maxItems: 4 },
                    item_keywords: {
                      type: 'array',
                      items: { type: 'string' },
                      minItems: 3,
                      maxItems: 6,
                    },
                    target_price_brl: {
                      type: 'object',
                      properties: {
                        min: { type: 'number' },
                        max: { type: 'number' },
                      },
                      required: ['min', 'max'],
                    },
                    narrative: { type: 'string' },
                  },
                  required: [
                    'kit_type',
                    'box_keywords',
                    'item_keywords',
                    'target_price_brl',
                    'narrative',
                  ],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: 'function', function: { name: 'suggest_kit' } },
        },
      });
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        return new Response(
          JSON.stringify({
            error: 'Cota de IA do seu papel foi atingida. Fale com o administrador.',
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      throw error;
    }

    if (!aiRes.ok) {
      if (aiRes.status === 429) {
        return new Response(
          JSON.stringify({
            error: 'Limite de uso temporariamente excedido. Tente novamente em alguns instantes.',
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      if (aiRes.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Créditos de IA esgotados. Adicione créditos ao workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      const errText = await aiRes.text();
      console.error('AI gateway error', aiRes.status, errText);
      return new Response(JSON.stringify({ error: 'Erro ao consultar IA' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const aiJson = await aiRes.json();
    const toolCall = aiJson?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments;
    if (!argsStr) {
      return new Response(JSON.stringify({ error: 'Resposta vazia da IA' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const suggestion = JSON.parse(argsStr);

    return new Response(JSON.stringify({ suggestion }), {
      status: 200,
      headers: contractResponseHeaders(contrato.version, corsHeaders),
    });
  } catch (e) {
    console.error('kit-ai-builder error:', e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : 'Erro desconhecido' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
}));
