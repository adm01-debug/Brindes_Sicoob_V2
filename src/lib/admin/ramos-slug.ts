/**
 * Slug canônico de ramo/segmento de atividade — usado como chave do filtro
 * "Ramos/Segmentos" e gravado em ramo_atividade.slug / ramo_atividade_filho.slug.
 */
export function toRamoSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
