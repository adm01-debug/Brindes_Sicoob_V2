// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
// ============================================================
// EDGE FUNCTION: kit-identity-suggest
// Recebe nome + lista de itens do kit e sugere identidade visual
// (tag curta + cor hex + ícone lucide). Usa Lovable AI Gateway
// com tool-calling para JSON estrito. Modelo barato e rápido.
// Hardening: Zod validation + bot protection (rate limit).
// ============================================================
import { z } from '../_shared/zod-validate.ts';
import { runBotProtection } from '../_shared/bot-protection.ts';
import { authenticateRequest } from '../_shared/auth.ts';
import { callAiWithTracking, QuotaExceededError } from '../_shared/ai-usage.ts';
import { escapePromptField } from '../_shared/prompt-safety.ts';

const PALETTE = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#F97316',
  '#6366F1',
  '#0EA5E9',
];

const ICONS = [
  'Package',
  'Gift',
  'Briefcase',
  'Coffee',
  'Heart',
  'Sparkles',
  'Trophy',
  'Leaf',
  'Star',
  'Rocket',
  'Sun',
  'Moon',
  'Zap',
  'Flame',
  'Award',
];

const BodySchema = z.object({
  name: z.string().max(200).optional(),
  description: z.string().max(500).nullable().optional(),
  items: z
    .array(
      z.object({
        name: z.string().max(200).optional(),
        sku: z.string().max(100).optional(),
      }),
    )
    .max(50)
    .optional(),
});

Deno.serve(withStructuredLogging("kit-identity-suggest", async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: getCorsHeaders(req) });

  try {
    // Bot protection + rate limit (10 req / 60s, block 1h)
    const protection = await runBotProtection(
      req,
      {
        endpoint: 'kit-identity-suggest',
        maxRequests: 10,
        windowSeconds: 60,
        blockSeconds: 3600,
        allowSearchBots: false,
      },
      getCorsHeaders(req),
    );
    if (!protection.allowed) return protection.blockResponse!;

    const auth = await authenticateRequest(req);

    const raw = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: 'Parâmetros inválidos',
          details: parsed.error.flatten().fieldErrors,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const name = (parsed.data.name ?? '').trim();
    const items = parsed.data.items ?? [];
    if (!name && items.length === 0) {
      return new Response(JSON.stringify({ error: 'Forneça name ou items' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: 'LOVABLE_API_KEY ausente' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const itemList = items
      .map((i) => i?.name)
      .filter(Boolean)
      .join(', ')
      .slice(0, 800);

    const systemPrompt = `Você nomeia identidades visuais de kits corporativos brasileiros.
Devolva: tag curta (1-2 palavras CAPSLOCK), cor (HEX da paleta) e ícone (lucide).
Paleta cores: ${PALETTE.join(', ')}.
Ícones disponíveis: ${ICONS.join(', ')}.
Escolha o que melhor combina com o tema. Tag deve ser MARKETING, ex.: ONBOARDING, NATAL, VIP.`;

    // name/description vêm do corpo da requisição (digitados pelo usuário) e
    // itemList vem de nomes de produtos do catálogo externo: escapar antes do prompt.
    const userPrompt = `Kit: "${escapePromptField(name || 'sem nome', 200)}"\nItens: ${escapePromptField(itemList || 'nenhum', 800)}\n${parsed.data.description ? `Descrição: ${escapePromptField(parsed.data.description, 500)}` : ''}`;

    let aiRes: Response;
    try {
      aiRes = await callAiWithTracking({
        userId: auth.userId,
        functionName: 'kit-identity-suggest',
        model: 'google/gemini-2.5-flash-lite',
        apiKey: LOVABLE_API_KEY,
        requestBody: {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          tools: [
            {
              type: 'function',
              function: {
                name: 'suggest_identity',
                description: 'Devolve a identidade sugerida',
                parameters: {
                  type: 'object',
                  properties: {
                    tag: { type: 'string', maxLength: 20 },
                    color: { type: 'string', enum: PALETTE },
                    icon: { type: 'string', enum: ICONS },
                    rationale: { type: 'string', maxLength: 120 },
                  },
                  required: ['tag', 'color', 'icon'],
                },
              },
            },
          ],
          tool_choice: { type: 'function', function: { name: 'suggest_identity' } },
        },
      });
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        return new Response(JSON.stringify({ error: 'Cota de IA do seu papel foi atingida.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw error;
    }

    if (!aiRes.ok) {
      const text = await aiRes.text();
      return new Response(
        JSON.stringify({ error: `AI ${aiRes.status}`, details: text.slice(0, 200) }),
        {
          status: aiRes.status === 429 ? 429 : 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const json = await aiRes.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    if (!call?.function?.arguments) {
      return new Response(JSON.stringify({ error: 'Resposta IA inválida' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const out = JSON.parse(call.function.arguments);
    return new Response(JSON.stringify({ suggestion: out }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message ?? 'Erro' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));
