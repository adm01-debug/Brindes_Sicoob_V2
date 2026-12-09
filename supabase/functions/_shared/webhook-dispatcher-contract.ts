export interface WebhookDispatchModes {
  target_webhook_id?: string;
  retry_after_attempt?: number;
  replay_delivery_id?: string;
  test_mode?: boolean;
  test_config_id?: string;
}

/** Valida combinações antes da autorização e do despacho de efeitos externos. */
export function validateWebhookDispatchModes(input: WebhookDispatchModes): string | null {
  const hasRetryTarget = input.target_webhook_id !== undefined;
  const hasRetryAttempt = input.retry_after_attempt !== undefined;
  if (hasRetryTarget !== hasRetryAttempt) {
    return "target_webhook_id e retry_after_attempt devem ser informados juntos";
  }
  if (
    (hasRetryTarget && (input.test_mode || input.replay_delivery_id)) ||
    (input.test_mode && input.replay_delivery_id)
  ) {
    return "Retry, teste e replay são modos exclusivos";
  }
  if (input.test_config_id !== undefined && !input.test_mode) {
    return "test_config_id exige test_mode";
  }
  return null;
}

export interface DecisaoDeAssinatura {
  /** O webhook declarou `secret_ref`, logo a entrega tem de ir assinada. */
  exigeAssinatura: boolean;
  /** Segredo a usar no HMAC, quando houver. */
  segredo: string | null;
  /** Quando preenchido, a entrega nao pode acontecer. */
  erro: string | null;
}

/**
 * EDG-16: decide se a entrega pode sair e com qual segredo.
 *
 * O despachante consultava so o ambiente da edge (`Deno.env.get`) e assinava
 * apenas `if (secret)`. Um `secret_ref` cadastrado pelo portal, cujo valor vive
 * em `integration_credentials`, nao era encontrado e a entrega saia **sem** o
 * header `X-Signature-256` — quem recebe nao tinha como distinguir a entrega
 * real de um POST forjado.
 *
 * Regra: quem declara `secret_ref` exige segredo; sem valor a entrega e
 * recusada. Sem `secret_ref` e escolha explicita de nao assinar.
 */
export function decidirAssinatura(
  secretRef: string | null | undefined,
  segredoResolvido: string | null | undefined,
): DecisaoDeAssinatura {
  const ref = typeof secretRef === "string" ? secretRef.trim() : "";
  if (ref === "") return { exigeAssinatura: false, segredo: null, erro: null };

  const segredo = typeof segredoResolvido === "string" && segredoResolvido !== ""
    ? segredoResolvido
    : null;
  if (segredo) return { exigeAssinatura: true, segredo, erro: null };

  return {
    exigeAssinatura: true,
    segredo: null,
    erro: `Segredo "${ref}" nao esta em integration_credentials nem no ambiente da edge: entrega recusada para nao sair sem assinatura.`,
  };
}
