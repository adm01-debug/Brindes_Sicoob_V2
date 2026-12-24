import { type ProposalTemplateData } from "../ProposalHtmlTemplate";

/**
 * PLB-10: o total da proposta não dizia se impostos estavam dentro. Sem regra
 * fiscal decidida (PLB-58), a proposta não pode inventar alíquota — então ela
 * declara a situação: o que está incluído e o que ainda falta calcular.
 */
export function taxSituationLines(data: Pick<ProposalTemplateData, "taxesIncluded" | "taxesPending" | "taxNote">): string[] {
  const included = (data.taxesIncluded ?? []).map(t => t.trim()).filter(Boolean);
  const pending = (data.taxesPending ?? []).map(t => t.trim()).filter(Boolean);
  const lines: string[] = [];
  if (included.length > 0) lines.push(`Incluídos no valor: ${included.join(", ")}.`);
  if (pending.length > 0) lines.push(`Não incluídos (calculados na emissão da nota): ${pending.join(", ")}.`);
  if (lines.length === 0) lines.push("Não informado nesta proposta. Confirme com o vendedor antes de aprovar.");
  if (data.taxNote?.trim()) lines.push(data.taxNote.trim());
  return lines;
}

/**
 * PLB-10: le as tres colunas fiscais do orcamento e devolve as linhas do PDF,
 * mais o sinal de "ha algo a declarar". Usado pela tela e pelo WhatsApp para
 * nao divergirem do PDF.
 */
export function quoteTaxState(quote: { taxes_included?: string[] | null; taxes_pending?: string[] | null; tax_note?: string | null }) {
  const taxesIncluded = quote.taxes_included ?? [];
  const taxesPending = quote.taxes_pending ?? [];
  const taxNote = quote.tax_note ?? undefined;
  const lines = taxSituationLines({ taxesIncluded, taxesPending, taxNote });
  const hasTaxes = taxesIncluded.length > 0 || taxesPending.length > 0 || !!taxNote;
  return { lines, hasTaxes };
}

export function ProposalTaxes({ data }: { data: Pick<ProposalTemplateData, "taxesIncluded" | "taxesPending" | "taxNote"> }) {
  const lines = taxSituationLines(data);
  const pending = (data.taxesPending ?? []).filter(t => t.trim());
  return (
    <div style={{ marginTop: "8px", border: "1px solid #e0e0e0", borderRadius: "6px", overflow: "hidden" }}>
      <div style={{ backgroundColor: pending.length > 0 ? "#fff8e1" : "#f5f5f5", padding: "6px 16px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.4px", color: pending.length > 0 ? "#8d6e00" : "#555" }}>
        Tributos
      </div>
      <div style={{ padding: "7px 16px", fontSize: "11px", color: "#555", lineHeight: 1.5 }}>
        {lines.map((line, index) => (
          <div key={index} style={index === lines.length - 1 && pending.length > 0 && line.startsWith("Não incluídos") ? { color: "#b26a00", fontWeight: 600 } : undefined}>{line}</div>
        ))}
      </div>
    </div>
  );
}