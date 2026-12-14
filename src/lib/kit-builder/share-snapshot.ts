/**
 * Composicao congelada do kit no link de apresentacao (PLA-T067).
 *
 * O link publico lia `custom_kits` ao vivo: editar o kit depois de enviar o
 * link mostrava ao cliente outra composicao — item trocado, cor ou quantidade
 * diferente — sem que ele soubesse. O snapshot grava, no momento da geracao,
 * exatamente o payload publico que a edge `kit-public-view` serve.
 *
 * O shape e o mesmo de `KitPublicData['kit']` (`src/pages/PublicKitViewPage.tsx`),
 * ja sem custo, SKU nem ids internos: nada aqui pode vazar dado de fornecedor.
 */

export const KIT_SHARE_SNAPSHOT_VERSION = 1;

export interface KitShareSnapshotItem {
  name: string;
  quantity: number;
  category: string | null;
  imageUrl: string | null;
  selectedColor: { name: string; hex?: string } | null;
  isOptional: boolean;
}

export interface KitShareSnapshotBox {
  name: string;
  imageUrl: string | null;
  dimensions: Record<string, unknown> | null;
}

export interface KitShareSnapshotKit {
  name: string;
  kit_type: string | null;
  kit_quantity: number | null;
  volume_usage_percent: number | null;
  box: KitShareSnapshotBox | null;
  items: KitShareSnapshotItem[];
}

export interface KitShareSnapshot {
  version: number;
  kit: KitShareSnapshotKit;
}

/** Linha de `custom_kits` da qual o snapshot e derivado. */
export interface CustomKitSnapshotSource {
  name?: string | null;
  kit_type?: string | null;
  kit_quantity?: number | null;
  volume_usage_percent?: number | null;
  box_data?: unknown;
  items_data?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function projectItem(raw: unknown): KitShareSnapshotItem | null {
  const item = asRecord(raw);
  if (!item) return null;
  const color = asRecord(item.selectedColor);
  const colorName = color ? asString(color.name) : null;
  const colorHex = color ? asString(color.hex) : null;
  return {
    name: asString(item.name) ?? 'Item',
    quantity: asNumber(item.quantity) ?? 0,
    category: asString(item.category),
    imageUrl: asString(item.imageUrl) ?? asString(item.image_url),
    selectedColor: colorName ? (colorHex ? { name: colorName, hex: colorHex } : { name: colorName }) : null,
    isOptional: item.isOptional === true,
  };
}

function projectBox(raw: unknown): KitShareSnapshotBox | null {
  const box = asRecord(raw);
  if (!box) return null;
  const dimensions = asRecord(box.dimensions);
  return {
    name: asString(box.name) ?? 'Caixa',
    imageUrl: asString(box.imageUrl) ?? asString(box.image_url),
    dimensions: dimensions ? { ...dimensions } : null,
  };
}

export function buildKitShareSnapshot(source: CustomKitSnapshotSource): KitShareSnapshot {
  const rawItems = Array.isArray(source.items_data) ? source.items_data : [];
  const items = rawItems
    .map(projectItem)
    .filter((item): item is KitShareSnapshotItem => item !== null);
  return {
    version: KIT_SHARE_SNAPSHOT_VERSION,
    kit: {
      name: asString(source.name) ?? 'Kit',
      kit_type: asString(source.kit_type),
      kit_quantity: asNumber(source.kit_quantity),
      volume_usage_percent: asNumber(source.volume_usage_percent),
      box: projectBox(source.box_data),
      items,
    },
  };
}
