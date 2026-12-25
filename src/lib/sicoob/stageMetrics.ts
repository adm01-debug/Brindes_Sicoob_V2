/**
 * SIC-123 — métricas por etapa do pedido Sicoob.
 *
 * O tempo de cada etapa sai de `sicoob_order_history` (um registro por mudança
 * de status, escrito pelo trigger `record_sicoob_order_status_event`). Toda
 * métrica carrega o próprio denominador para não apresentar média sem amostra.
 */

export interface EventoStatus {
  order_id: string;
  previous_status: string | null;
  new_status: string;
  created_at: string;
}

export interface TempoDeEtapa {
  status: string;
  amostras: number;
  mediaHoras: number | null;
  medianaHoras: number | null;
}

export interface MetricasDeEtapa {
  etapas: TempoDeEtapa[];
  pedidosMedidos: number;
  cicloTotalMedioHoras: number | null;
  cicloTotalMedianoHoras: number | null;
}

const HORA_MS = 3_600_000;

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0
    ? (ordenados[meio - 1] + ordenados[meio]) / 2
    : ordenados[meio];
}

function media(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function arredondar(valor: number | null): number | null {
  return valor === null ? null : Math.round(valor * 100) / 100;
}

/** Agrupa os eventos por pedido, em ordem cronológica. */
export function agruparEventosPorPedido(eventos: EventoStatus[]): Map<string, EventoStatus[]> {
  const porPedido = new Map<string, EventoStatus[]>();
  for (const evento of eventos) {
    const lista = porPedido.get(evento.order_id) ?? [];
    lista.push(evento);
    porPedido.set(evento.order_id, lista);
  }
  for (const lista of porPedido.values()) {
    lista.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }
  return porPedido;
}

/**
 * Duração de cada status = intervalo entre entrar nele e sair dele. Eventos
 * com timestamp inválido ou fora de ordem são ignorados em vez de gerar
 * duração negativa.
 */
export function calcularTemposDeEtapa(eventos: EventoStatus[]): MetricasDeEtapa {
  const porPedido = agruparEventosPorPedido(eventos);
  const duracoes = new Map<string, number[]>();
  const ciclos: number[] = [];

  for (const lista of porPedido.values()) {
    for (let indice = 0; indice < lista.length - 1; indice += 1) {
      const atual = lista[indice];
      const proximo = lista[indice + 1];
      const inicio = new Date(atual.created_at).getTime();
      const fim = new Date(proximo.created_at).getTime();
      if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) continue;
      const horas = (fim - inicio) / HORA_MS;
      const lista_duracoes = duracoes.get(atual.new_status) ?? [];
      lista_duracoes.push(horas);
      duracoes.set(atual.new_status, lista_duracoes);
    }
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (lista.length >= 2) {
      const inicio = new Date(primeiro.created_at).getTime();
      const fim = new Date(ultimo.created_at).getTime();
      if (Number.isFinite(inicio) && Number.isFinite(fim) && fim >= inicio) {
        ciclos.push((fim - inicio) / HORA_MS);
      }
    }
  }

  const etapas = Array.from(duracoes.entries())
    .map(([status, valores]) => ({
      status,
      amostras: valores.length,
      mediaHoras: arredondar(media(valores)),
      medianaHoras: arredondar(mediana(valores)),
    }))
    .sort((a, b) => (b.mediaHoras ?? 0) - (a.mediaHoras ?? 0));

  return {
    etapas,
    pedidosMedidos: porPedido.size,
    cicloTotalMedioHoras: arredondar(media(ciclos)),
    cicloTotalMedianoHoras: arredondar(mediana(ciclos)),
  };
}

/** Filtra eventos do período antes de calcular, para não misturar competências. */
export function filtrarPorPeriodo(eventos: EventoStatus[], de: Date, ate: Date): EventoStatus[] {
  const inicio = de.getTime();
  const fim = ate.getTime();
  return eventos.filter((evento) => {
    const quando = new Date(evento.created_at).getTime();
    return Number.isFinite(quando) && quando >= inicio && quando <= fim;
  });
}

/** Rótulo seguro para etapa sem amostra — nunca mostrar média de zero pedidos. */
export function formatarDuracao(horas: number | null): string {
  if (horas === null) return 'sem amostra';
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 48) return `${horas.toFixed(1)} h`;
  return `${(horas / 24).toFixed(1)} dias`;
}
