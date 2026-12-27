// Base dos contratos por grupo. Fica separado de `edge-contracts.ts` para que
// cada arquivo de grupo importe o ajudante sem criar ciclo com o agregador.
//
// Sem import de runtime: estes arquivos são lidos pelas edges (Deno, Zod 3) e
// pela suíte de contrato da raiz (Node, Zod 4).

import type {
  ContractFieldSpec,
  ContractSpec,
  ContractVersion,
} from "../contract-envelope.ts";

/** Texto de erro que a v1 precisa continuar devolvendo, por endpoint. */
export interface LegacyMessages {
  validation_failed: string;
  invalid_json: string;
  empty_body: string;
}

/** Um endpoint, duas versões: v1 descarta chave desconhecida, v2 recusa. */
export function versionar(
  endpoint: string,
  fieldsV1: readonly ContractFieldSpec[],
  fieldsV2: readonly ContractFieldSpec[],
  observacao: string,
): Record<ContractVersion, ContractSpec> {
  return {
    v1: { endpoint, version: "v1", unknownKeys: "strip", fields: fieldsV1, observacao },
    v2: { endpoint, version: "v2", unknownKeys: "reject", fields: fieldsV2, observacao },
  };
}

/** Atalho para endpoint cuja v1 e v2 têm os mesmos campos. */
export function mesmaForma(
  endpoint: string,
  fields: readonly ContractFieldSpec[],
  observacao: string,
): Record<ContractVersion, ContractSpec> {
  return versionar(endpoint, fields, fields, observacao);
}

/** Mensagem legada única para as três falhas, como os catch genéricos faziam. */
export function legadaUnica(texto: string): LegacyMessages {
  return { validation_failed: texto, invalid_json: texto, empty_body: texto };
}

export type { ContractFieldSpec, ContractSpec, ContractVersion };
