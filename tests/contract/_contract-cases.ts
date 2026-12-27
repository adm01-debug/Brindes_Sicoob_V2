// Gerador de casos de contrato a partir da especificação declarativa.
//
// Por que gerado e não escrito à mão: o pedido é cobrir, para TODO endpoint,
// payload válido + campo ausente + tipo errado + valor vazio. Escrever isso à
// mão por campo envelhece mal (campo novo entra sem caso) e inflaria o diff.
// Aqui cada caso sai da própria `ContractSpec`, então um campo novo no contrato
// já nasce com os três casos negativos.

import type {
  ContractFieldSpec,
  ContractSpec,
} from "../../supabase/functions/_shared/contract-envelope.ts";
import {
  CONTRACT_FIELD_CODES,
  type ContractFieldCode,
} from "../../supabase/functions/_shared/contract-envelope.ts";

const UUID_EXEMPLO = "11111111-2222-4333-8444-555555555555";

/** Valor válido para um campo, usado para montar o payload-base. */
export function exemploValido(field: ContractFieldSpec): unknown {
  switch (field.kind) {
    case "uuid":
      return UUID_EXEMPLO;
    case "email":
      return "contato@exemplo.com.br";
    case "url":
      return "https://exemplo.com.br/hook";
    case "datetime":
      return "2026-12-25T12:00:00.000Z";
    case "string":
      return "x".repeat(Math.max(field.min ?? 1, 1));
    case "int":
      return Math.max(field.min ?? 1, 1);
    case "number":
      return Math.max(field.min ?? 1, 1);
    case "boolean":
      return true;
    case "enum":
      return (field.values ?? ["valor"])[0];
    case "object":
      return Object.fromEntries(
        (field.fields ?? [])
          .filter((f) => f.required)
          .map((f) => [f.name, exemploValido(f)]),
      );
    case "array": {
      const unico = field.fields?.length === 1 ? field.fields[0] : undefined;
      const item = unico && unico.name === "" && unico.kind !== "object"
        ? exemploValido(unico)
        : Object.fromEntries(
          (field.fields ?? [])
            .filter((f) => f.required)
            .map((f) => [f.name, exemploValido(f)]),
        );
      const minimo = Math.max(field.min ?? 1, 1);
      return Array.from({ length: minimo }, () => item);
    }
    case "unknown":
    default:
      return { qualquer: "coisa" };
  }
}

/** Payload mínimo que passa: só os campos obrigatórios. */
export function payloadMinimo(spec: ContractSpec): Record<string, unknown> {
  return Object.fromEntries(
    spec.fields.filter((f) => f.required).map((f) => [f.name, exemploValido(f)]),
  );
}

/** Payload completo que passa: obrigatórios + opcionais preenchidos. */
export function payloadCompleto(spec: ContractSpec): Record<string, unknown> {
  return Object.fromEntries(spec.fields.map((f) => [f.name, exemploValido(f)]));
}

/** Valor do tipo errado para o campo (nunca coincide com o tipo aceito). */
function valorDeTipoErrado(field: ContractFieldSpec): unknown {
  switch (field.kind) {
    case "int":
    case "number":
      return "não é número";
    case "boolean":
      return "não é booleano";
    case "object":
      return "não é objeto";
    case "array":
      return "não é lista";
    case "unknown":
      // `unknown` aceita qualquer coisa: não existe tipo errado.
      return undefined;
    default:
      // string, uuid, email, url, datetime e enum: número nunca é aceito.
      return 42;
  }
}

export interface CasoDeContrato {
  nome: string;
  payload: unknown;
  /** Campo que o envelope deve apontar. */
  campoEsperado: string;
  /**
   * Códigos aceitos para esse campo. É lista porque Zod 3 e Zod 4 divergem em
   * um caso: valor de tipo errado num `enum` sai como `invalid_type` no 3 e
   * como `invalid_value` no 4. Onde não há divergência, a lista tem um item só.
   */
  codigosAceitos: ContractFieldCode[];
}

/**
 * Casos negativos derivados da especificação:
 *  - campo obrigatório ausente  -> `required`
 *  - campo com tipo errado      -> `invalid_type` (ou `invalid_format` em enum)
 *  - string obrigatória vazia   -> `empty`
 */
/**
 * Achata a árvore de campos em pares (caminho, campo), para o gerador cobrir
 * também sub-campo de objeto e campo de item de lista. Sem isso, afrouxar um
 * sub-campo do contrato passava despercebido: nenhum caso negativo o tocava.
 */
export function camposAchatados(
  fields: readonly ContractFieldSpec[],
  prefixo = "",
): Array<{ caminho: string; field: ContractFieldSpec }> {
  const saida: Array<{ caminho: string; field: ContractFieldSpec }> = [];
  for (const field of fields) {
    if (field.name === "") continue; // item escalar de lista: não é campo nomeado
    const caminho = prefixo === "" ? field.name : `${prefixo}.${field.name}`;
    saida.push({ caminho, field });
    if (field.kind === "object" && field.fields) {
      saida.push(...camposAchatados(field.fields, caminho));
    }
    if (field.kind === "array" && field.fields) {
      saida.push(...camposAchatados(field.fields, `${caminho}[0]`));
    }
  }
  return saida;
}

/** Grava um valor no caminho achatado, criando o que faltar pelo meio. */
function gravarNoCaminho(alvo: Record<string, unknown>, caminho: string, valor: unknown): void {
  const partes = caminho.split(".");
  let atual: Record<string, unknown> = alvo;
  for (let i = 0; i < partes.length - 1; i += 1) {
    const parte = partes[i] ?? "";
    const ehLista = parte.endsWith("[0]");
    const nome = ehLista ? parte.slice(0, -3) : parte;
    if (ehLista) {
      const lista = Array.isArray(atual[nome]) ? (atual[nome] as unknown[]) : [{}];
      if (typeof lista[0] !== "object" || lista[0] === null) lista[0] = {};
      atual[nome] = lista;
      atual = lista[0] as Record<string, unknown>;
    } else {
      if (typeof atual[nome] !== "object" || atual[nome] === null) atual[nome] = {};
      atual = atual[nome] as Record<string, unknown>;
    }
  }
  const ultima = partes[partes.length - 1] ?? "";
  if (valor === undefined) delete atual[ultima];
  else atual[ultima] = valor;
}

export function casosNegativos(spec: ContractSpec): CasoDeContrato[] {
  const casos: CasoDeContrato[] = [];
  const base = payloadMinimo(spec);

  for (const field of spec.fields) {
    if (field.required && field.kind !== "unknown") {
      const semCampo = { ...base };
      delete semCampo[field.name];
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: sem o campo obrigatório ${field.name}`,
        payload: semCampo,
        campoEsperado: field.name,
        codigosAceitos: [CONTRACT_FIELD_CODES.required],
      });
    }

    const tipoErrado = valorDeTipoErrado(field);
    if (tipoErrado !== undefined) {
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: ${field.name} com tipo errado`,
        payload: { ...base, [field.name]: tipoErrado },
        campoEsperado: field.name,
        codigosAceitos: field.kind === "enum"
          ? [CONTRACT_FIELD_CODES.invalidValue, CONTRACT_FIELD_CODES.invalidType]
          : [CONTRACT_FIELD_CODES.invalidType],
      });
    }

    const ehTextoComMinimo = (field.kind === "string" && (field.min ?? 0) >= 1) ||
      field.kind === "uuid" || field.kind === "email" || field.kind === "url" ||
      field.kind === "datetime" || field.kind === "enum";
    if (field.required && ehTextoComMinimo) {
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: ${field.name} vazio`,
        payload: { ...base, [field.name]: "" },
        campoEsperado: field.name,
        // String vazia em campo com `min(1)` é `empty`; com `min` maior que 1
        // o vazio falha por tamanho (`too_short`), que é o mesmo defeito dito
        // com mais precisão. Em uuid/email/url/datetime/enum o vazio falha pelo
        // formato/valor, não pelo tamanho.
        codigosAceitos: field.kind === "string"
          ? (field.min ?? 0) > 1
            ? [CONTRACT_FIELD_CODES.empty, CONTRACT_FIELD_CODES.tooShort]
            : [CONTRACT_FIELD_CODES.empty]
          : field.kind === "enum"
          ? [CONTRACT_FIELD_CODES.invalidValue]
          : [CONTRACT_FIELD_CODES.invalidFormat],
      });
    }

    if (field.kind === "enum" && field.required) {
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: ${field.name} fora dos valores aceitos`,
        payload: { ...base, [field.name]: "valor-que-nao-existe" },
        campoEsperado: field.name,
        codigosAceitos: [CONTRACT_FIELD_CODES.invalidValue],
      });
    }
  }

  // Sub-campo de objeto e campo de item de lista: mesmos três casos, pelo
  // caminho achatado. O payload-base precisa trazer o pai preenchido, senão o
  // erro apontaria o pai e não o sub-campo.
  for (const { caminho, field } of camposAchatados(spec.fields)) {
    if (!caminho.includes(".")) continue;
    const comPai = payloadCompleto(spec);

    if (field.required && field.kind !== "unknown") {
      const semCampo = JSON.parse(JSON.stringify(comPai)) as Record<string, unknown>;
      gravarNoCaminho(semCampo, caminho, undefined);
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: sem o sub-campo obrigatório ${caminho}`,
        payload: semCampo,
        campoEsperado: caminho,
        codigosAceitos: [CONTRACT_FIELD_CODES.required],
      });
    }

    const tipoErrado = valorDeTipoErrado(field);
    if (tipoErrado !== undefined) {
      const comTipoErrado = JSON.parse(JSON.stringify(comPai)) as Record<string, unknown>;
      gravarNoCaminho(comTipoErrado, caminho, tipoErrado);
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: sub-campo ${caminho} com tipo errado`,
        payload: comTipoErrado,
        campoEsperado: caminho,
        codigosAceitos: field.kind === "enum"
          ? [CONTRACT_FIELD_CODES.invalidValue, CONTRACT_FIELD_CODES.invalidType]
          : [CONTRACT_FIELD_CODES.invalidType],
      });
    }

    if (field.required && (field.kind === "string" && (field.min ?? 0) >= 1)) {
      const vazio = JSON.parse(JSON.stringify(comPai)) as Record<string, unknown>;
      gravarNoCaminho(vazio, caminho, "");
      casos.push({
        nome: `${spec.endpoint} ${spec.version}: sub-campo ${caminho} vazio`,
        payload: vazio,
        campoEsperado: caminho,
        codigosAceitos: (field.min ?? 0) > 1
          ? [CONTRACT_FIELD_CODES.empty, CONTRACT_FIELD_CODES.tooShort]
          : [CONTRACT_FIELD_CODES.empty],
      });
    }
  }

  return casos;
}
