/**
 * Regras do destino de notificação (`public.webhook_configs`), compartilhadas
 * pelo painel de /admin/conexoes > Webhooks > Notificações.
 *
 * Os limites espelham os CHECK da migration
 * `20261209150000_webhook_configs_destinos_de_notificacao.sql`; o banco é quem
 * garante, o formulário só evita a viagem de ida e volta.
 */
import { z } from "zod";

export const MAX_DESTINOS = 30;
export const MAX_RETRIES_LIMITE = 10;
export const RETRY_DELAY_MIN_SEGUNDOS = 10;
export const RETRY_DELAY_MAX_SEGUNDOS = 3600;
/** Espelha `MAX_RETRY_WAIT_MS` e `RETRY_WAIT_BUDGET_MS` de webhook-dispatcher/notification-configs.ts. */
export const ESPERA_MAXIMA_ENTRE_TENTATIVAS_SEGUNDOS = 15;
export const ORCAMENTO_DE_ESPERA_SEGUNDOS = 45;

/** Prefixo aceito pela allowlist de segredos (secrets-manager) para webhooks de saída. */
export const PREFIXO_SECRET_REF = "OUTBOUND_WEBHOOK_SECRET_NOTIF_";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/** Nome do segredo de assinatura; o valor é cadastrado em Credenciais, nunca aqui. */
export function gerarSecretRef(): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return PREFIXO_SECRET_REF + Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join("");
}

function hostEhLocalOuLiteralDeIp(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === "localhost"
    || host.endsWith(".localhost")
    || host.endsWith(".internal")
    || host.includes(":")
    || /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

export const destinoSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(120, "Nome com até 120 caracteres"),
  system: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Informe o sistema de destino")
    .max(40, "Sistema com até 40 caracteres")
    .regex(/^[a-z0-9][a-z0-9_-]*$/, "Use letras minúsculas, números, hífen ou _"),
  url: z
    .string()
    .trim()
    .max(2048, "URL com até 2048 caracteres")
    .superRefine((valor, ctx) => {
      let parsed: URL;
      try {
        parsed = new URL(valor);
      } catch {
        ctx.addIssue({ code: "custom", message: "URL inválida" });
        return;
      }
      if (parsed.protocol !== "https:" || /\s/.test(valor)) {
        ctx.addIssue({ code: "custom", message: "A URL precisa começar com https://" });
      } else if (hostEhLocalOuLiteralDeIp(parsed)) {
        ctx.addIssue({ code: "custom", message: "Use um endereço público (nada de localhost ou IP)" });
      }
    }),
  events: z.array(z.string().min(1)).min(1, "Escolha ao menos um evento").max(100),
  assinar: z.boolean(),
  max_retries: z.number().int("Número inteiro").min(0, "Mínimo 0").max(MAX_RETRIES_LIMITE, `Máximo ${MAX_RETRIES_LIMITE}`),
  retry_delay_seconds: z
    .number()
    .int("Número inteiro")
    .min(RETRY_DELAY_MIN_SEGUNDOS, `Mínimo ${RETRY_DELAY_MIN_SEGUNDOS} s`)
    .max(RETRY_DELAY_MAX_SEGUNDOS, `Máximo ${RETRY_DELAY_MAX_SEGUNDOS} s`),
});

export type DestinoFormValues = z.infer<typeof destinoSchema>;

export const DESTINO_FORM_INICIAL: DestinoFormValues = {
  name: "",
  system: "",
  url: "",
  events: [],
  assinar: true,
  max_retries: 3,
  retry_delay_seconds: 60,
};

/** Mostra só o domínio: caminho e query de webhook costumam carregar token. */
export function mascararUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}/…`;
  } catch {
    return "URL inválida";
  }
}

/**
 * Explica a política que a edge realmente aplica: a espera entre tentativas é
 * limitada e o total de retentativas cabe num orçamento de espera, porque a
 * função não pode ficar minutos aberta.
 */
export function descreverTentativas(maxRetries: number | null, retryDelaySeconds: number | null): string {
  const pedido = Math.max(0, Math.min(MAX_RETRIES_LIMITE, Math.trunc(maxRetries ?? 3)));
  const espera = Math.max(0, Math.min(ESPERA_MAXIMA_ENTRE_TENTATIVAS_SEGUNDOS, Math.trunc(retryDelaySeconds ?? 60)));
  const cabem = espera === 0 ? pedido : Math.floor(ORCAMENTO_DE_ESPERA_SEGUNDOS / espera);
  const retries = Math.min(pedido, cabem);
  if (retries === 0) return "1 tentativa, sem repetição";
  return `1 tentativa + até ${retries} ${retries === 1 ? "repetição" : "repetições"}, ${espera} s entre elas`;
}

export function rotuloDeStatus(statusCode: number | null, sucesso: boolean | null): string {
  if (statusCode === null) return sucesso ? "OK" : "Sem resposta";
  return `HTTP ${statusCode}`;
}
