/**
 * Linhas de exportacao da lista de clientes (FE-192).
 *
 * Sai do componente para ser testavel sem montar a pagina e para garantir que
 * a planilha carregue exatamente a lista filtrada que o usuario esta vendo.
 */
import type { CrmCompany } from "@/types/crm";
import { getCompanyDisplayName } from "@/types/crm";

export const CLIENT_EXPORT_COLUMNS = [
  "Nome",
  "Razão Social",
  "CNPJ",
  "Ramo",
  "Cidade",
  "UF",
  "Telefone",
  "E-mail",
  "Cadastrado em",
] as const;

export function formatClientDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR");
}

export function buildClientExportRows(clients: ReadonlyArray<CrmCompany>): Array<Record<string, string>> {
  return clients.map((company) => ({
    Nome: getCompanyDisplayName(company),
    "Razão Social": company.razao_social ?? "",
    CNPJ: company.cnpj ?? "",
    Ramo: company.ramo_atividade ?? "",
    Cidade: company.cidade ?? "",
    UF: company.estado ?? "",
    Telefone: company._deprecated_phone ?? "",
    "E-mail": company._deprecated_email ?? "",
    "Cadastrado em": formatClientDate(company.created_at),
  }));
}