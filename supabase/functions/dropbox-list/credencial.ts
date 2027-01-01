/**
 * Acesso ao Dropbox. O token de acesso vence em cerca de 4 horas: com o token de
 * renovação e o app configurados, a função gera um novo quando precisa. O
 * `DROPBOX_ACCESS_TOKEN` fixo continua valendo como alternativa.
 */
type Buscar = (servico: string, url: string, init: RequestInit) => Promise<Response>;

const MARGEM_MS = 5 * 60 * 1000;
let emUso: { token: string; venceEm: number; renovacao: string } | null = null;

function lerRenovacao() {
  const refreshToken = Deno.env.get("DROPBOX_REFRESH_TOKEN");
  const appKey = Deno.env.get("DROPBOX_APP_KEY");
  const appSecret = Deno.env.get("DROPBOX_APP_SECRET");
  return refreshToken && appKey && appSecret ? { refreshToken, appKey, appSecret } : null;
}

export function temCredencial(): boolean {
  return lerRenovacao() !== null || !!Deno.env.get("DROPBOX_ACCESS_TOKEN");
}

export async function obterToken(buscar: Buscar): Promise<string | null> {
  const renovacao = lerRenovacao();
  if (!renovacao) return Deno.env.get("DROPBOX_ACCESS_TOKEN") ?? null;
  if (emUso?.renovacao === renovacao.refreshToken && emUso.venceEm - MARGEM_MS > Date.now()) return emUso.token;

  const resposta = await buscar("dropbox", "https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: renovacao.refreshToken,
      client_id: renovacao.appKey,
      client_secret: renovacao.appSecret,
    }).toString(),
  });
  const dados = await resposta.json().catch(() => null) as { access_token?: string; expires_in?: number } | null;
  if (!resposta.ok || !dados?.access_token) {
    // Só o status: o corpo pode repetir dado da credencial.
    console.error("Dropbox recusou a renovação do acesso:", resposta.status);
    throw new Error("Não foi possível renovar o acesso ao Dropbox");
  }
  emUso = {
    token: dados.access_token,
    venceEm: Date.now() + (dados.expires_in ?? 0) * 1000,
    renovacao: renovacao.refreshToken,
  };
  return emUso.token;
}
