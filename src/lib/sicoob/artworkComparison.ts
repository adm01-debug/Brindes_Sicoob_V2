// PLB-18: a especificacao tecnica congelada junto da versao de arte precisa ser
// legivel e comparavel. O snapshot do item aceita tres formatos historicos
// (array de personalizacoes, objeto com `personalizations` e objeto unico), e
// todos precisam render o mesmo resultado.
export type ArtworkSpecificationEntry = {
  techniqueId: string;
  colors: number | null;
  widthCm: number | null;
  heightCm: number | null;
};

export type ArtworkSpecSnapshot = Record<string, unknown> | unknown[] | null | undefined;

function toPositiveNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function snapshotEntries(snapshot: ArtworkSpecSnapshot): unknown[] {
  if (snapshot === null || snapshot === undefined) return [];
  if (Array.isArray(snapshot)) return snapshot;
  const personalizations = (snapshot as Record<string, unknown>).personalizations;
  if (Array.isArray(personalizations)) return personalizations;
  return Object.keys(snapshot).length === 0 ? [] : [snapshot];
}

function firstText(values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function firstPositiveNumber(values: unknown[]): number | null {
  for (const value of values) {
    const parsed = toPositiveNumber(value);
    if (parsed !== null) return parsed;
  }
  return null;
}

function toSpecificationEntry(entry: unknown): ArtworkSpecificationEntry | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const raw = entry as Record<string, unknown>;
  const technique = firstText([raw.techniqueId, raw.technique_id, raw.area_id]);
  if (!technique) return null;
  return {
    techniqueId: technique,
    colors: firstPositiveNumber([raw.colors, raw.colors_count, raw.num_cores]),
    widthCm: firstPositiveNumber([raw.width, raw.width_cm, raw.largura_cm]),
    heightCm: firstPositiveNumber([raw.height, raw.height_cm, raw.altura_cm]),
  };
}

export function readArtworkSpecification(snapshot: ArtworkSpecSnapshot): ArtworkSpecificationEntry[] {
  const entries: ArtworkSpecificationEntry[] = [];
  for (const raw of snapshotEntries(snapshot)) {
    const entry = toSpecificationEntry(raw);
    if (entry) entries.push(entry);
  }
  return entries;
}

function formatArea(entry: ArtworkSpecificationEntry): string | null {
  if (entry.widthCm && entry.heightCm) return `${entry.widthCm}×${entry.heightCm} cm`;
  if (entry.widthCm) return `largura ${entry.widthCm} cm`;
  if (entry.heightCm) return `altura ${entry.heightCm} cm`;
  return null;
}

export function describeArtworkSpecification(entry: ArtworkSpecificationEntry): string {
  const parts = [entry.techniqueId];
  if (entry.colors) parts.push(`${entry.colors} cor${entry.colors > 1 ? 'es' : ''}`);
  const area = formatArea(entry);
  if (area) parts.push(area);
  return parts.join(' · ');
}

function describeEntryChange(
  before: ArtworkSpecificationEntry | undefined,
  after: ArtworkSpecificationEntry,
): string[] {
  if (!before) return [`${after.techniqueId}: adicionada`];
  const notes: string[] = [];
  if (before.colors !== after.colors) {
    notes.push(`${after.techniqueId}: cores ${before.colors ?? '—'} → ${after.colors ?? '—'}`);
  }
  if (before.widthCm !== after.widthCm || before.heightCm !== after.heightCm) {
    notes.push(`${after.techniqueId}: área ${formatArea(before) ?? '—'} → ${formatArea(after) ?? '—'}`);
  }
  return notes;
}

export type ArtworkVersionComparison = {
  fileChanged: boolean;
  specificationChanged: boolean;
  changes: string[];
};

export function compareArtworkVersions(
  previous: { fileSha256?: string | null; snapshot: ArtworkSpecSnapshot },
  current: { fileSha256?: string | null; snapshot: ArtworkSpecSnapshot },
): ArtworkVersionComparison {
  const before = readArtworkSpecification(previous.snapshot);
  const after = readArtworkSpecification(current.snapshot);
  const beforeByTechnique = new Map(before.map((entry) => [entry.techniqueId, entry]));
  const afterByTechnique = new Map(after.map((entry) => [entry.techniqueId, entry]));
  const changes = [
    ...before
      .filter((entry) => !afterByTechnique.has(entry.techniqueId))
      .map((entry) => `${entry.techniqueId}: removida`),
    ...after.flatMap((entry) => describeEntryChange(beforeByTechnique.get(entry.techniqueId), entry)),
  ];

  const fileChanged = Boolean(
    previous.fileSha256 && current.fileSha256 && previous.fileSha256 !== current.fileSha256,
  );

  return { fileChanged, specificationChanged: changes.length > 0, changes };
}