/**
 * EDG-18: complemento de pedido devolvido por automacao externa.
 *
 * O pedido Sicoob publica evento em `outbound_event_queue`; a automacao (n8n ou
 * qualquer destino) pode devolver dados que ela descobriu. Esse retorno nunca
 * altera valor, status ou itens — so preenche `enrichment`. A validacao acontece
 * aqui antes de chamar a RPC, para o operador ver o motivo em portugues em vez
 * do erro do banco.
 */

export interface CampoDoComplemento {
  chave: string;
  rotulo: string;
  tipo: "texto" | "data" | "numero" | "url";
  descricao: string;
}

/** Catalogo dos campos que a automacao pode devolver e que a tela mostra. */
export const CAMPOS_DO_COMPLEMENTO: readonly CampoDoComplemento[] = [
  {
    chave: "prazo_confirmado",
    rotulo: "Prazo confirmado",
    tipo: "data",
    descricao: "Data que o fornecedor confirmou para produção.",
  },
  {
    chave: "codigo_fornecedor",
    rotulo: "Código no fornecedor",
    tipo: "texto",
    descricao: "Pedido de compra no sistema do fornecedor.",
  },
  {
    chave: "observacao_producao",
    rotulo: "Observação de produção",
    tipo: "texto",
    descricao: "Restrição ou detalhe informado pela produção.",
  },
  {
    chave: "transportadora_sugerida",
    rotulo: "Transportadora sugerida",
    tipo: "texto",
    descricao: "Transportadora proposta pela cotação automática.",
  },
  {
    chave: "rastreio_previsto",
    rotulo: "Rastreio previsto",
    tipo: "url",
    descricao: "Link de acompanhamento previsto para o envio.",
  },
] as const;

const CHAVES_PROTEGIDAS = new Set(["id", "status", "total_amount"]);

export interface ResultadoDaValidacao {
  ok: boolean;
  problemas: string[];
  aceitos: Record<string, string | number>;
}

function ehDataValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

function ehUrlValida(valor: string): boolean {
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** Regra de formato por tipo, para o valor de texto ja aparado. */
function problemaDeFormato(campo: CampoDoComplemento, texto: string): string | null {
  if (campo.tipo === 'data' && !ehDataValida(texto)) {
    return `"${campo.rotulo}" precisa estar no formato AAAA-MM-DD.`;
  }
  if (campo.tipo === 'url' && !ehUrlValida(texto)) {
    return `"${campo.rotulo}" precisa ser um endereço http(s).`;
  }
  return null;
}

/**
 * Valida um valor do catalogo. Devolve o valor normalizado ou o motivo da recusa.
 * Separado para que `validarComplemento` fique so com o laco e as regras gerais.
 */
function validarCampoDoCatalogo(
  campo: CampoDoComplemento,
  valor: unknown,
): { ok: true; valor: string | number } | { ok: false; problema: string } {
  if (valor === null || valor === '') return { ok: false, problema: '' };

  if (campo.tipo === 'numero') {
    const n = typeof valor === 'number' ? valor : Number(valor);
    return Number.isFinite(n)
      ? { ok: true, valor: n }
      : { ok: false, problema: `"${campo.rotulo}" precisa ser numérico.` };
  }

  if (typeof valor !== 'string') {
    return { ok: false, problema: `"${campo.rotulo}" precisa ser texto.` };
  }

  const texto = valor.trim();
  if (texto === '') return { ok: false, problema: '' };

  const problema = problemaDeFormato(campo, texto);
  return problema ? { ok: false, problema } : { ok: true, valor: texto };
}

/** Chave fora do catalogo: a automacao pode evoluir antes desta tela. */
function validarCampoDesconhecido(
  chave: string,
  valor: unknown,
): { ok: true; valor: string | number } | { ok: false; problema: string } {
  if (valor === null || valor === '') return { ok: false, problema: '' };
  if (typeof valor === 'number') return { ok: true, valor };
  if (typeof valor !== 'string') {
    return { ok: false, problema: `"${chave}" precisa ser texto.` };
  }
  const texto = valor.trim();
  if (texto === '') return { ok: false, problema: '' };
  return { ok: true, valor: texto };
}

/** Uma chave do complemento: protegida, conhecida no catalogo ou livre. */
function validarChave(
  chave: string,
  valor: unknown,
): { ok: true; valor: string | number } | { ok: false; problema: string } {
  if (CHAVES_PROTEGIDAS.has(chave)) {
    return {
      ok: false,
      problema: `"${chave}" não pode vir no complemento: valor, status e identificador mudam pelo fluxo comercial.`,
    };
  }
  const campo = CAMPOS_DO_COMPLEMENTO.find((c) => c.chave === chave);
  return campo ? validarCampoDoCatalogo(campo, valor) : validarCampoDesconhecido(chave, valor);
}

/**
 * Valida o JSON que a automacao devolveu.
 *
 * Regras: precisa ser objeto; campo protegido (valor/status/id) e recusado com
 * o nome na mensagem; chave desconhecida e aceita como texto livre (a automacao
 * pode evoluir antes desta tela), mas chave conhecida tem o tipo conferido.
 */
export function validarComplemento(bruto: unknown): ResultadoDaValidacao {
  if (bruto === null || typeof bruto !== 'object' || Array.isArray(bruto)) {
    return { ok: false, problemas: ['O complemento precisa ser um objeto JSON.'], aceitos: {} };
  }

  const entradas = Object.entries(bruto as Record<string, unknown>);
  if (entradas.length === 0) {
    return { ok: false, problemas: ['O complemento está vazio: nada a registrar.'], aceitos: {} };
  }

  const problemas: string[] = [];
  const aceitos: Record<string, string | number> = {};

  for (const [chave, valor] of entradas) {
    const resultado = validarChave(chave, valor);
    if (resultado.ok) aceitos[chave] = resultado.valor;
    else if (resultado.problema !== '') problemas.push(resultado.problema);
  }

  return { ok: problemas.length === 0 && Object.keys(aceitos).length > 0, problemas, aceitos };
}

/** Leitura do complemento gravado, na ordem do catalogo, sem campo desconhecido. */
export function complementoVisivel(
  enrichment: Record<string, unknown> | null | undefined,
): Array<{ chave: string; rotulo: string; valor: string }> {
  if (!enrichment) return [];
  const linhas: Array<{ chave: string; rotulo: string; valor: string }> = [];
  for (const campo of CAMPOS_DO_COMPLEMENTO) {
    const valor = enrichment[campo.chave];
    if (valor === null || valor === undefined || valor === "") continue;
    linhas.push({ chave: campo.chave, rotulo: campo.rotulo, valor: String(valor) });
  }
  return linhas;
}

/** Chaves gravadas que nao estao no catalogo (automacao evoluiu sozinha). */
export function chavesDesconhecidas(
  enrichment: Record<string, unknown> | null | undefined,
): string[] {
  if (!enrichment) return [];
  const conhecidas = new Set(CAMPOS_DO_COMPLEMENTO.map((c) => c.chave));
  return Object.keys(enrichment).filter((k) => !conhecidas.has(k));
}

/** Texto de resumo para log e toast. */
export function resumoDoComplemento(enrichment: Record<string, unknown> | null | undefined): string {
  const linhas = complementoVisivel(enrichment);
  if (linhas.length === 0) return "Pedido sem complemento automático.";
  return `${linhas.length} campo(s) complementado(s): ${linhas.map((l) => l.rotulo).join(", ")}.`;
}
