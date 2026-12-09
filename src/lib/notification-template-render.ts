/**
 * Modelos de notificação — lado da tela do admin (`/admin/notificacoes`):
 * catálogo de eventos, validação ao salvar e pré-visualização.
 *
 * Espelho de `supabase/functions/_shared/notification-template.ts` (que também
 * lê a tabela e resolve o texto na edge). As funções puras são idênticas e
 * `tests/unit/notification-template-parity.test.ts` reprova se divergirem.
 * Sem o `CACHE_MODELOS_MS`, o resolvedor e o tipo do client: só a edge usa.
 */
export type CanalModelo = "app" | "email" | "whatsapp" | "push" | "sms";

export interface VariavelEvento {
  nome: string;
  descricao: string;
  exemplo: string;
}

export interface EventoNotificacao {
  system: string;
  event_type: string;
  rotulo: string;
  /** Canais em que o evento realmente consome modelo hoje. */
  canais: readonly CanalModelo[];
  variaveis: readonly VariavelEvento[];
  padrao: { title: string; message: string };
}

/**
 * Eventos que já consomem modelo. Um evento só entra aqui junto com o produtor
 * que chama `resolverTextoNotificacao`; catálogo sem produtor seria tela morta.
 */
export const EVENTOS_NOTIFICACAO: readonly EventoNotificacao[] = [
  {
    system: "orcamentos",
    event_type: "followup_sem_visualizacao",
    rotulo: "Orçamento enviado e não visualizado (lembrete ao vendedor)",
    canais: ["app"],
    variaveis: [
      { nome: "numero_orcamento", descricao: "Número do orçamento", exemplo: "ORC-2026-0142" },
      { nome: "cliente", descricao: "Nome do cliente", exemplo: "Coop. Exemplo" },
    ],
    padrao: {
      title: "Orçamento {{numero_orcamento}} sem visualização",
      message: "Cliente {{cliente}} ainda não abriu o link. Considere enviar follow-up.",
    },
  },
];

export const LIMITE_TITULO = 500;
export const LIMITE_MENSAGEM = 5000;

const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g;

export function encontrarEvento(system: string, eventType: string): EventoNotificacao | undefined {
  return EVENTOS_NOTIFICACAO.find((e) => e.system === system && e.event_type === eventType);
}

/** Nomes de variáveis usadas no texto, sem repetição, na ordem em que aparecem. */
export function variaveisDoTexto(texto: string): string[] {
  const nomes: string[] = [];
  for (const m of texto.matchAll(PLACEHOLDER)) {
    if (m[1] && !nomes.includes(m[1])) nomes.push(m[1]);
  }
  return nomes;
}

/** `{{` ou `}}` que sobram depois de tirar os placeholders válidos. */
function temChaveSolta(texto: string): boolean {
  const resto = texto.replace(PLACEHOLDER, "");
  return resto.includes("{{") || resto.includes("}}");
}

/** Erros (PT-BR) de um texto frente às variáveis permitidas; lista vazia = válido. */
export function validarTexto(
  texto: string,
  permitidas: readonly string[],
  limite: number,
  campo: string,
): string[] {
  const erros: string[] = [];
  if (!texto.trim()) erros.push(`${campo} é obrigatório`);
  if (texto.length > limite) erros.push(`${campo} passa de ${limite} caracteres`);
  if (temChaveSolta(texto)) erros.push(`${campo} tem "{{" ou "}}" fora do formato {{variavel}}`);
  for (const nome of variaveisDoTexto(texto)) {
    if (!permitidas.includes(nome)) erros.push(`${campo} usa a variável desconhecida {{${nome}}}`);
  }
  return erros;
}

/** Substitui as variáveis; `null` se alguma não for permitida ou não tiver valor. */
export function renderizarTexto(
  texto: string,
  permitidas: readonly string[],
  valores: Record<string, string | number | null | undefined>,
  limite: number,
): string | null {
  if (temChaveSolta(texto)) return null;
  let invalido = false;
  const saida = texto.replace(PLACEHOLDER, (_inteiro, nome: string) => {
    const valor = valores[nome];
    if (!permitidas.includes(nome) || valor === undefined || valor === null) {
      invalido = true;
      return "";
    }
    return String(valor);
  });
  if (invalido) return null;
  const final = saida.trim().slice(0, limite);
  return final ? final : null;
}

export interface ModeloSalvo {
  system: string;
  event_type: string;
  channel: string;
  title_template: string;
  message_template: string;
}

export interface TextoNotificacao {
  title: string;
  message: string;
  origem: "modelo" | "padrao";
}

/** Renderiza título e mensagem do modelo; `null` se qualquer um dos dois falhar. */
export function renderizarModelo(
  evento: EventoNotificacao,
  modelo: Pick<ModeloSalvo, "title_template" | "message_template">,
  valores: Record<string, string | number | null | undefined>,
): { title: string; message: string } | null {
  const permitidas = evento.variaveis.map((v) => v.nome);
  const title = renderizarTexto(modelo.title_template, permitidas, valores, LIMITE_TITULO);
  const message = renderizarTexto(modelo.message_template, permitidas, valores, LIMITE_MENSAGEM);
  return title && message ? { title, message } : null;
}

/** Texto padrão do código renderizado com os valores (nunca falha para evento do catálogo). */
export function textoPadrao(
  evento: EventoNotificacao,
  valores: Record<string, string | number | null | undefined>,
): { title: string; message: string } {
  const renderizado = renderizarModelo(
    evento,
    { title_template: evento.padrao.title, message_template: evento.padrao.message },
    valores,
  );
  if (renderizado) return renderizado;
  // Valor ausente: o padrão do código ainda precisa sair. Variável sem valor vira "?".
  const completos = Object.fromEntries(evento.variaveis.map((v) => [v.nome, valores[v.nome] ?? "?"]));
  return renderizarModelo(
    evento,
    { title_template: evento.padrao.title, message_template: evento.padrao.message },
    completos,
  ) as { title: string; message: string };
}
