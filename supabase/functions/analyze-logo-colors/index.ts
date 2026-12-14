// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { authenticateRequest, authErrorResponse } from '../_shared/auth.ts';
import { callAiWithTracking, QuotaExceededError } from '../_shared/ai-usage.ts';
import { z } from '../_shared/zod-validate.ts';
import { runBotProtection } from '../_shared/bot-protection.ts';
import { fetchExternal, InsecureUrlError } from '../_shared/external-fetch.ts';

Deno.serve(withStructuredLogging("analyze-logo-colors", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate
    const auth = await authenticateRequest(req);

    const protection = await runBotProtection(req, {
      endpoint: 'analyze-logo-colors',
      maxRequests: 20,
      windowSeconds: 60,
      blockSeconds: 1800,
      customIdentifier: `user:${auth.userId}`,
    }, corsHeaders);
    if (!protection.allowed) return protection.blockResponse!;
    const LogoSchema = z.object({
      imageBase64: z.string().min(10, 'imageBase64 is required').max(10_000_000, 'Image too large'),
    });

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid request body" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const parsed = LogoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.issues[0]?.message || "Invalid input" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { imageBase64 } = parsed.data;

    // Teto de bytes para imagem buscada em host externo: o max(10_000_000) do schema
    // so limita a string recebida na requisicao, nao o conteudo que a URL devolve.
    // 7,5 MB brutos viram ~10 MB em base64, o mesmo teto do campo imageBase64.
    const MAX_REMOTE_IMAGE_BYTES = 7_500_000;

    // Handle HTTP URLs: fetch the image and convert to base64
    let imageContent = imageBase64;
    if (imageBase64.startsWith("http://") || imageBase64.startsWith("https://")) {
      try {
        // assertExternalUrl (dentro de fetchExternal) exige HTTPS e recusa
        // localhost, IP reservado e URL com credenciais: sem isso qualquer
        // usuário logado fazia o servidor buscar a rede interna da nuvem.
        // redirect: "error" impede que um 302 leve o fetch para destino interno
        // já validado; timeout de 10s evita segurar o worker.
        const imgResponse = await fetchExternal(imageBase64, { redirect: "error" }, 10_000);
        if (!imgResponse.ok) throw new Error(`Failed to fetch image: ${imgResponse.status}`);
        // content-type vem do host da URL recebida na requisicao (dado externo):
        // normaliza sem caso antes de checar, porque "image/SVG+xml" passava
        // pelo includes("svg") e virava bloco de texto/XML no payload do modelo.
        const rawContentType = imgResponse.headers.get("content-type") || "image/png";
        const contentType = rawContentType.split(";")[0].trim().toLowerCase();

        if (contentType.includes("svg")) {
          return new Response(JSON.stringify({ 
            error: "Formato SVG não é suportado para análise de cores. Por favor, envie a logo em PNG, JPG ou WEBP." 
          }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        
        // Le o corpo em pedacos para rejeitar antes de materializar a imagem inteira:
        // host externo pode omitir content-length e inflar o payload mandado ao modelo.
        const reader = imgResponse.body?.getReader();
        if (!reader) throw new Error("Empty image body");
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          if (totalBytes > MAX_REMOTE_IMAGE_BYTES) {
            await reader.cancel();
            return new Response(JSON.stringify({ error: "Image too large" }), {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          chunks.push(value);
        }
        const uint8Array = new Uint8Array(totalBytes);
        let chunkOffset = 0;
        for (const chunk of chunks) {
          uint8Array.set(chunk, chunkOffset);
          chunkOffset += chunk.byteLength;
        }
        let binary = "";
        for (let i = 0; i < uint8Array.length; i++) {
          binary += String.fromCharCode(uint8Array[i]);
        }
        const base64 = btoa(binary);
        // So MIME de imagem entra no data URL: o host externo nao pode rotular
        // o corpo que devolveu como text/plain para que o modelo o leia como texto.
        const safeContentType = /^image\/[a-z0-9.+-]+$/.test(contentType) ? contentType : "image/png";
        imageContent = `data:${safeContentType};base64,${base64}`;
      } catch (fetchErr) {
        if (fetchErr instanceof InsecureUrlError) {
          return new Response(JSON.stringify({
            error: "URL de imagem não permitida. Envie a logo como data URL (PNG, JPG ou WEBP) ou use um endereço HTTPS público.",
          }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        console.error("Error fetching image URL:", fetchErr);
        return new Response(JSON.stringify({ error: "Failed to fetch image from URL" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // MIME do data URL mandado pelo cliente (dado externo): exige imagem e
    // compara sem caso, porque "data:Image/SVG+xml" escapava do startsWith.
    const declaredMime = imageContent.toLowerCase().startsWith("data:")
      ? imageContent.slice(5).split(/[;,]/)[0].trim().toLowerCase()
      : "image/png";
    if (declaredMime.includes("svg") || !declaredMime.startsWith("image/")) {
      return new Response(JSON.stringify({ 
        error: "Formato SVG não é suportado para análise de cores. Por favor, envie a logo em PNG, JPG ou WEBP." 
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const model = "google/gemini-2.5-flash";

    const aiResponse = await callAiWithTracking({
      userId: auth.userId,
      functionName: "analyze-logo-colors",
      model,
      apiKey: LOVABLE_API_KEY,
      requestBody: {
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze this logo image and extract ALL distinct colors present in it.
For each color, return:
- name: a human-readable color name in Portuguese (e.g. "Azul Escuro", "Vermelho")
- hex: the exact hex color code (e.g. "#003DA5")

Rules:
- Ignore white backgrounds (but include white if it's PART of the logo design)
- Ignore transparency
- Extract between 1-10 colors
- Order by visual prominence (most dominant first)
- Be precise with the hex values — match the actual pixel colors

Return ONLY a JSON array, no markdown, no explanation. Example:
[{"name":"Azul Marinho","hex":"#003DA5"},{"name":"Vermelho","hex":"#E4002B"}]`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageContent.startsWith("data:") ? imageContent : `data:image/png;base64,${imageContent}`
                }
              }
            ]
          }
        ],
      },
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, tente novamente em alguns segundos." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await aiResponse.text();
      console.error("AI error:", aiResponse.status, t);
      throw new Error(`AI gateway error: ${aiResponse.status}`);
    }

    const data = await aiResponse.json();
    const content = data.choices?.[0]?.message?.content || "[]";
    
    let colors;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      colors = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    } catch {
      console.error("Failed to parse AI response:", content);
      colors = [];
    }

    return new Response(JSON.stringify({ colors }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    if (e instanceof QuotaExceededError) {
      return new Response(JSON.stringify({ error: "Cota de IA excedida este mês." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if ((e as any)?.status === 401 || (e as any)?.status === 403) {
      return authErrorResponse(e, corsHeaders);
    }
    console.error("analyze-logo-colors error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
