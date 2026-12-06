/**
 * Transportadoras que atendem um destino.
 * Le do espelho local (copia do Singu V2) — nunca da origem.
 */
import {
  atendeUf,
  fetchTransportadorasFromEspelho,
  type TransportadoraEspelho,
} from '@/components/admin/suppliers-manager/suppliers-from-singu';

export interface CarrierOption {
  id: string;
  nome: string;
  homologada: boolean;
}

/** Converte o registro do espelho na opcao exibida na UI. */
export function carrierOptionFromEspelho(transportadora: TransportadoraEspelho): CarrierOption {
  const nome =
    [transportadora.nome_fantasia, transportadora.razao_social, transportadora.cnpj]
      .map((valor) => (valor ?? '').trim())
      .find((valor) => valor.length > 0) ?? '';
  return {
    id: transportadora.source_id,
    nome: nome || 'Transportadora sem nome',
    homologada: transportadora.homologado === true,
  };
}

/** Filtra as transportadoras que atendem a UF e ordena homologadas primeiro. */
export function carriersForUf(transportadoras: TransportadoraEspelho[], uf: string): CarrierOption[] {
  const alvo = (uf ?? '').trim().toUpperCase();
  const atendem = transportadoras.filter((t) => t.ativo !== false && atendeUf(t, alvo));
  return atendem
    .map(carrierOptionFromEspelho)
    .sort((a, b) => {
      if (a.homologada !== b.homologada) return a.homologada ? -1 : 1;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
}

/** Busca no espelho e devolve as transportadoras que atendem a UF. */
export async function fetchCarriersForUf(uf: string): Promise<{ carriers: CarrierOption[]; ok: boolean }> {
  if (!uf) return { carriers: [], ok: true };
  const { transportadoras, ok } = await fetchTransportadorasFromEspelho();
  return { carriers: carriersForUf(transportadoras, uf), ok };
}
