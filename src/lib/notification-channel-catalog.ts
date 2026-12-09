/**
 * Catálogo dos canais de entrega mostrados em `/admin/notificacoes`.
 *
 * Espelha as CHECKs de `notification_channels` (migration 20261209140000):
 * `name` e `provider_name` fixos e `whatsapp`/`sms` só desligados. O sino do app
 * não entra aqui: é sempre entregue e não pode ser desativado.
 */
export type NomeCanal = "email" | "push" | "whatsapp" | "sms";

export interface CanalCatalogoUi {
  name: NomeCanal;
  rotulo: string;
  provedor: string;
  provedorRotulo: string;
  descricao: string;
  /** `false` = não há entrega implementada; o canal só pode ficar desligado. */
  entregaImplementada: boolean;
}

export const CANAIS_CATALOGO: readonly CanalCatalogoUi[] = [
  {
    name: "email",
    rotulo: "E-mail",
    provedor: "resend",
    provedorRotulo: "Resend",
    descricao: "Entrega as notificações adiadas (Não Perturbe) e os resumos por e-mail.",
    entregaImplementada: true,
  },
  {
    name: "push",
    rotulo: "Push no navegador",
    provedor: "webpush",
    provedorRotulo: "Web Push (VAPID)",
    descricao: "Avisa os dispositivos inscritos quando uma notificação chega ao sino.",
    entregaImplementada: true,
  },
  {
    name: "whatsapp",
    rotulo: "WhatsApp",
    provedor: "whatsapp_cloud",
    provedorRotulo: "WhatsApp Cloud API",
    descricao: "Sem entrega implementada: não há provedor nem credencial configurados.",
    entregaImplementada: false,
  },
  {
    name: "sms",
    rotulo: "SMS",
    provedor: "twilio",
    provedorRotulo: "Twilio",
    descricao: "Sem entrega implementada: não há provedor nem credencial configurados.",
    entregaImplementada: false,
  },
];

export function encontrarCanal(name: string): CanalCatalogoUi | undefined {
  return CANAIS_CATALOGO.find((c) => c.name === name);
}

/** Erro (PT-BR) se a combinação não puder ser gravada; `null` = pode gravar. */
export function validarCanal(name: string, ativo: boolean): string | null {
  const canal = encontrarCanal(name);
  if (!canal) return `Canal desconhecido: ${name}`;
  if (ativo && !canal.entregaImplementada) {
    return `${canal.rotulo} não tem entrega implementada e não pode ser ativado`;
  }
  return null;
}
