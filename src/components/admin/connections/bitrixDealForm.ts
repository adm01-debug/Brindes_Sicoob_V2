import type { BitrixDealInput } from "@/services/bitrixSyncService";

export type BitrixDealMode = "create" | "update";

export interface DealFormState {
  id: string;
  title: string;
  value: string;
  currency: string;
  stage: string;
  closeDate: string;
  companyId: string;
  comments: string;
}

export const EMPTY_DEAL_FORM: DealFormState = {
  id: "", title: "", value: "", currency: "BRL", stage: "", closeDate: "", companyId: "", comments: "",
};

type Parsed<T> = { ok: true; value?: T } | { ok: false; error: string };

function parseValue(raw: string): Parsed<number> {
  if (!raw.trim()) return { ok: true };
  const value = Number(raw.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(value) || value < 0) return { ok: false, error: "O valor deve ser um número maior ou igual a zero." };
  return { ok: true, value };
}

function parseCurrency(raw: string): Parsed<string> {
  const currency = raw.trim();
  if (!currency) return { ok: true };
  if (!/^[A-Za-z]{3}$/.test(currency)) return { ok: false, error: "A moeda deve ter 3 letras (ex.: BRL)." };
  return { ok: true, value: currency.toUpperCase() };
}

function requiredFieldError(mode: BitrixDealMode, form: DealFormState): string | null {
  if (mode === "update") return form.id.trim() ? null : "Informe o ID do negócio no Bitrix24.";
  return form.title.trim() ? null : "Informe o título do negócio.";
}

/** Campo de texto vazio não vai no payload (na atualização, "vazio" = não mexer). */
function textFields(form: DealFormState): BitrixDealInput {
  const pairs: Array<[keyof BitrixDealInput, string]> = [
    ["title", form.title], ["stage", form.stage], ["closeDate", form.closeDate],
    ["companyId", form.companyId], ["comments", form.comments],
  ];
  const input: Record<string, string> = {};
  for (const [key, raw] of pairs) if (raw.trim()) input[key] = raw.trim();
  return input as BitrixDealInput;
}

/** Converte o formulário no payload da edge `bitrix-sync` (create_deal/update_deal). */
export function buildDealInput(mode: BitrixDealMode, form: DealFormState): { input?: BitrixDealInput; error?: string } {
  const missing = requiredFieldError(mode, form);
  if (missing) return { error: missing };
  const value = parseValue(form.value);
  if (!value.ok) return { error: value.error };
  const currency = parseCurrency(form.currency);
  if (!currency.ok) return { error: currency.error };

  const input: BitrixDealInput = { ...textFields(form) };
  if (mode === "update") input.id = form.id.trim();
  if (value.value !== undefined) input.value = value.value;
  if (currency.value) input.currency = currency.value;
  const changed = Object.keys(input).filter((key) => key !== "id");
  if (mode === "update" && changed.length === 0) return { error: "Preencha ao menos um campo para atualizar." };
  return { input };
}
