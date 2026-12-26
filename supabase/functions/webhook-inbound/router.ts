/**
 * EDG-17: nucleo de roteamento do webhook de entrada.
 *
 * O handler so gravava o evento em `inbound_webhook_events` e parava ali: a
 * coluna `processed` significava "aceito" (assinatura + allowlist), nao
 * "tratado". O dado do parceiro ficava parado num log. Aqui a decisao de
 * roteamento e pura, para o `webhook-inbound-processor` executar e para o
 * cenario ter teste sem subir servidor.
 */

export const MAX_EVENT_TYPE_LENGTH = 100;

export interface InboundRouteInput {
  /** `inbound_webhook_endpoints.source_system` do endpoint que recebeu. */
  sourceSystem: string | null | undefined;
  /** Cabecalho `x-event` normalizado pelo handler. */
  eventType: string | null | undefined;
  /** Corpo ja interpretado; `null` quando o JSON era invalido. */
  payload: unknown;
}

export type InboundRouteDecision =
  | { action: "forward"; targetEvent: string }
  | { action: "skip"; reason: string };

/**
 * Normaliza um identificador para o formato usado em eventos: minusculo,
 * apenas `[a-z0-9._-]`, sem repeticao de separador. Valor fora disso nao
 * vira evento porque o destino precisa de um nome estavel.
 */
export function normalizeIdentifier(raw: string | null | undefined): string {
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (value === "") return "";
  return value
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/[-_]{2,}/g, "_")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, MAX_EVENT_TYPE_LENGTH);
}

/**
 * Decide o que fazer com o evento aceito. Regras:
 * - sem `source_system` no endpoint ou com evento vazio/`unknown`, o evento e
 *   marcado como ignorado com motivo (nao some em silencio);
 * - payload `null` (JSON invalido) nao e encaminhado: um destino externo nao
 *   deve receber corpo ilegivel como se fosse dado;
 * - caso contrario o evento segue como `inbound.<source>.<event>`.
 */
export function routeInboundEvent(input: InboundRouteInput): InboundRouteDecision {
  const source = normalizeIdentifier(input.sourceSystem);
  if (source === "") {
    return { action: "skip", reason: "source_system_ausente" };
  }

  const event = normalizeIdentifier(input.eventType);
  if (event === "" || event === "unknown") {
    return { action: "skip", reason: "event_type_desconhecido" };
  }

  if (input.payload === null || input.payload === undefined) {
    return { action: "skip", reason: "payload_invalido" };
  }

  return { action: "forward", targetEvent: `inbound.${source}.${event}` };
}
/**
 * EDG-13: fontes que devem virar negocio no CRM nativo, em vez de so repassar o
 * evento para o dispatcher. O Bitrix saiu do projeto, mas a fonte "bitrix" fica
 * mapeada durante a migracao: evento que ainda chegar da ferramenta antiga
 * entra no mesmo `crm_deals` e nao se perde.
 */
export const FONTES_DE_CRM: readonly string[] = ["bitrix", "crm", "bitrix24"];

export function ehFonteDeCrm(sourceSystem: string | null | undefined): boolean {
  return FONTES_DE_CRM.includes(normalizeIdentifier(sourceSystem));
}
