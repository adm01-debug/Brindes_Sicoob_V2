/**
 * Decide se um valor de credencial e real ou placeholder de template. Pura, sem
 * import: mora fora de `credentials.ts` porque aquele arquivo importa
 * `npm:@supabase/supabase-js`, que o Vitest nao empacota — mesmo motivo de
 * `health-core.ts` existir ao lado de `connections-health-check`.
 */
export const EXTERNAL_SUPABASE_KEY_NAMES = new Set([
  "EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY",
  "EXTERNAL_PROMOBRIND_ANON_KEY",
  "EXTERNAL_CRM_SERVICE_ROLE_KEY",
  "EXTERNAL_CRM_ANON_KEY",
]);

export function isValidExternalSupabaseKey(value: string): boolean {
  // Chaves atuais do Supabase (publishable/secret).
  if (/^sb_(?:publishable|secret)_[A-Za-z0-9_-]{20,}$/.test(value)) return true;

  // Chaves legadas anon/service_role são JWTs. Validamos apenas a estrutura,
  // pois a assinatura só pode ser confirmada pelo projeto remoto.
  const jwtParts = value.split(".");
  return value.length >= 80 && jwtParts.length === 3 &&
    jwtParts.every((part) => /^[A-Za-z0-9_-]+$/.test(part));
}

/** Palavras de template de setup, em pt-BR e en. */
const PALAVRAS_DE_TEMPLATE = [
  "sua",
  "seu",
  "minha",
  "meu",
  "your",
  "my",
] as const;

/**
 * `EXTERNAL_CRM_URL` valeu `https://sua-url-crm.supabase.co` de 02/09 a
 * 02/12/2026 e **passou** pelo guarda de placeholder acima: ele exige a palavra
 * no inicio do valor (`^(?:...|SUA[_ -].*)$`) e aqui ela esta dentro do host.
 * A URL e sintaticamente valida, entao foi tratada como real por tres meses.
 * O erro que aparecia mentia sobre a causa: o runner dizia "URL/key ausente"
 * porque a CHAVE continha "..." e era anulada, enquanto a URL seguia boa — e
 * ninguem olhou para ela.
 *
 * A checagem vale **so** para host `*.supabase.co`, onde o primeiro rotulo e o
 * ref do projeto e nunca tem hifen. Fora dai um nome como
 * `meu-crm.empresa.com.br` pode ser host interno de verdade, e passa.
 *
 * Deliberadamente NAO exijo que o ref tenha a forma de 20 letras minusculas:
 * tentei, e a suite `credentials.test.ts` recusou, porque os fixtures usam
 * hosts sinteticos legitimos (`promobrind-real.supabase.co`,
 * `from-db.supabase.co`). A forma do ref e invariante nao documentada do
 * Supabase; a palavra de template e o defeito.
 */
export function hostEhPlaceholderDeTemplate(hostname: string): boolean {
  const sufixo = ".supabase.co";
  if (!hostname.endsWith(sufixo)) return false;
  const primeiroRotulo = hostname.slice(0, -sufixo.length).split(".")[0]
    .toLowerCase();
  return PALAVRAS_DE_TEMPLATE.some((palavra) =>
    primeiroRotulo === palavra || primeiroRotulo.startsWith(`${palavra}-`) ||
    primeiroRotulo.startsWith(`${palavra}_`)
  );
}

export function sanitizeResolvedCredential(
  name: string,
  value: string | null,
): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (
    upper === "PLACEHOLDER_VALUE_TO_BE_REPLACED" ||
    upper.includes("PLACEHOLDER_VALUE_TO_BE_REPLACED") ||
    // `YOUR[_ -]` cobria so o template em ingles. Este repo e pt-BR e o
    // template de setup usa `sua-`/`seu-`/`minha-`/`meu-`: sem estes, um valor
    // de template passava por credencial real.
    /^(?:CHANGEME|CHANGE_ME|TODO|PREENCHER|REPLACE_ME|(?:YOUR|SUA|SEU|MINHA|MEU)[_ -].*)$/i
      .test(trimmed) ||
    trimmed.includes("...") ||
    /^<[^>]+>$/.test(trimmed)
  ) {
    return null;
  }

  if (EXTERNAL_SUPABASE_KEY_NAMES.has(name) && !isValidExternalSupabaseKey(trimmed)) {
    return null;
  }

  if (name.endsWith("_URL")) {
    try {
      // Se for apenas o protocolo ou algo muito curto, falhamos
      if (trimmed.length < 10) return null;
      
      const url = new URL(trimmed);
      if (url.protocol !== "https:") return null;
      if (hostEhPlaceholderDeTemplate(url.hostname)) return null;
    } catch {
      return null;
    }
  }

  return trimmed;
}
