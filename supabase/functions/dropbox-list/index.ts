// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { runBotProtection } from '../_shared/bot-protection.ts';
import { authorize } from '../_shared/authorize.ts';
import { resolverPasta } from './pasta-autorizada.ts';
import { obterToken, temCredencial } from './credencial.ts';
import { z } from "npm:zod@3.23.8";
import { fetchWithBreaker, CircuitOpenError, circuitOpenResponse } from '../_shared/external-fetch.ts';

const BodySchema = z.object({
  path: z.string().max(1000).default(''),
  action: z.enum(['list', 'check', 'link']).default('list'),
  cursor: z.string().max(5000).optional(),
});

Deno.serve(withStructuredLogging("dropbox-list", async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // PLC-38: cada chamada consome a API do Dropbox. Sem limite, a rota
  // vira proxy para esgotar a cota da conta.
  const protection = await runBotProtection(req, {
    endpoint: 'dropbox-list',
    maxRequests: 20,
    windowSeconds: 60,
    blockSeconds: 600,
    allowSearchBots: false,
  }, corsHeaders);
  if (!protection.allowed) return protection.blockResponse!;

  try {
    // A conta guarda arte de vários clientes: só a equipe interna navega.
    const auth = await authorize(req, { requireRole: "supervisor" });
    if (!auth.ok) return auth.response;

    // Parse & validate body (graceful fallback for empty body)
    let body: z.infer<typeof BodySchema>;
    try {
      const raw = await req.json();
      const parsed = BodySchema.safeParse(raw);
      if (!parsed.success) {
        return new Response(
          JSON.stringify({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      body = parsed.data;
    } catch {
      body = { path: '', action: 'list' };
    }

    const { path, action, cursor } = body;
    const rootPath = Deno.env.get("DROPBOX_ROOT_PATH");

    // Check if Dropbox is configured
    if (action === "check") {
      return new Response(
        JSON.stringify({ connected: temCredencial() && !!rootPath }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!temCredencial() || !rootPath) {
      return new Response(
        JSON.stringify({ error: "Dropbox não configurado", entries: [] }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const raiz = rootPath.trim().replace(/\/+$/, "");
    const pasta = resolverPasta(raiz, path);
    if (!pasta) {
      return new Response(
        JSON.stringify({ error: "Pasta não autorizada", entries: [] }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const accessToken = await obterToken(fetchWithBreaker);

    const consultar = (rota: string, corpo: unknown) =>
      fetchWithBreaker("dropbox", `https://api.dropboxapi.com/2/files/${rota}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
      });

    // Endereço temporário do arquivo: o Dropbox o invalida em 4 horas.
    if (action === "link") {
      const resposta = await consultar("get_temporary_link", { path: pasta });
      const dados = await resposta.json();
      if (!resposta.ok || !dados.link) {
        console.error("Dropbox não gerou o link do arquivo:", resposta.status);
        throw new Error("Não foi possível abrir o arquivo no Dropbox");
      }
      return new Response(
        JSON.stringify({ link: dados.link }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // List files from Dropbox
    const dropboxResponse = cursor
      ? await consultar("list_folder/continue", { cursor })
      : await consultar("list_folder", {
        path: pasta,
        recursive: false,
        include_media_info: true,
        include_deleted: false,
        include_has_explicit_shared_members: false,
        include_mounted_folders: true,
        include_non_downloadable_files: false,
      });

    if (!dropboxResponse.ok) {
      const errorData = await dropboxResponse.json();
      console.error("Dropbox API error:", errorData);
      throw new Error(errorData.error_summary || "Erro na API do Dropbox");
    }

    const data = await dropboxResponse.json();
    // O cursor carrega a própria pasta: a continuação passa pelo mesmo limite.
    const itens = (data.entries as Record<string, unknown>[]).filter(
      (item) => !cursor || String(item.path_lower).startsWith(`${raiz.toLowerCase()}/`),
    );

    // Get thumbnails for images
    const entriesWithThumbnails = await Promise.all(
      itens.map(async (entry) => {
        const tag = entry[".tag"] as string;
        const name = entry.name as string;
        const pathLower = entry.path_lower as string;
        if (tag === "file" && /\.(jpg|jpeg|png|gif)$/i.test(name)) {
          try {
            const thumbnailResponse = await fetchWithBreaker(
              "dropbox", "https://content.dropboxapi.com/2/files/get_thumbnail_v2",
              {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${accessToken}`,
                  "Dropbox-API-Arg": JSON.stringify({
                    resource: { ".tag": "path", path: pathLower },
                    format: "jpeg",
                    size: "w128h128",
                    mode: "strict",
                  }),
                },
              }
            );

            if (thumbnailResponse.ok) {
              const blob = await thumbnailResponse.blob();
              const base64 = await blobToBase64(blob);
              return { ...entry, thumbnail_url: `data:image/jpeg;base64,${base64}` };
            }
          } catch (err) {
            console.error("Error getting thumbnail:", err);
          }
        }
        return entry;
      })
    );

    return new Response(
      JSON.stringify({
        entries: entriesWithThumbnails,
        // Caminho de fato listado: vazio quando é a pasta liberada, para a tela
        // não oferecer níveis acima dela.
        path: pasta.toLowerCase() === raiz.toLowerCase() ? "" : pasta,
        root: raiz,
        cursor: data.cursor,
        has_more: data.has_more,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    if (error instanceof CircuitOpenError) {
      return circuitOpenResponse(error, corsHeaders);
    }
    const msg = error instanceof Error ? error.message : "Erro interno";
    console.error("Error in dropbox-list:", msg);
    return new Response(
      JSON.stringify({ error: msg, entries: [] }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
