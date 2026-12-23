import { Gift, Heart, Leaf, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

/** Chaves do JSONB `tags` do catálogo usadas para casar produto com ocasião. */
export type OccasionId = "boas-vindas" | "eventos" | "relacionamento" | "sustentaveis";

type Occasion = {
  id: OccasionId;
  title: string;
  detail: string;
  Icon: typeof Gift;
  tone: string;
  /** Como o produto inteiro é casado com a ocasião. */
  match: (tags: Record<string, string[]>) => boolean;
  /** Casamento por `category.name`, quando a origem não traz tags. */
  categoryHint: RegExp;
};

const includes = (tags: Record<string, string[]>, key: string, value: string) =>
  (tags[key] ?? []).some((item) => item.toLowerCase().includes(value));

export const OCCASIONS: readonly Occasion[] = [
  {
    id: "boas-vindas",
    title: "Boas-vindas",
    detail: "Kits para novos colaboradores e cooperados",
    Icon: Gift,
    tone: "bg-[#E3F5F2] text-[#005E55]",
    match: (tags) => includes(tags, "endomarketing", "onboarding") || includes(tags, "datasComemorativas", "boas-vindas"),
    categoryHint: /kit|caneca|mochila/i,
  },
  {
    id: "eventos",
    title: "Eventos",
    detail: "Itens úteis para encontros e assembleias",
    Icon: Sparkles,
    tone: "bg-[#FFF0D6] text-[#774600]",
    match: (tags) => includes(tags, "datasComemorativas", "evento") || includes(tags, "nicho", "evento"),
    categoryHint: /caneca|garrafa|agenda/i,
  },
  {
    id: "relacionamento",
    title: "Relacionamento",
    detail: "Presentes para fortalecer vínculos",
    Icon: Heart,
    tone: "bg-[#F4EAF4] text-[#67345F]",
    match: (tags) => includes(tags, "datasComemorativas", "relacionamento") || includes(tags, "publicoAlvo", "cooperado"),
    categoryHint: /presente|gift|caixa/i,
  },
  {
    id: "sustentaveis",
    title: "Sustentáveis",
    detail: "Escolhas de menor impacto",
    Icon: Leaf,
    tone: "bg-[#EAF3DC] text-[#365314]",
    match: (tags) => includes(tags, "nicho", "sustent") || includes(tags, "temas", "sustent"),
    categoryHint: /eco|bambu|kraft|recicl/i,
  },
] as const;

type Matcher = {
  tags: Record<string, string[]>;
  categoryName: string;
};

/** Um produto entra na ocasião por tag quando a origem traz tags; senão, pela categoria. */
export function productMatchesOccasion(id: OccasionId, product: Matcher): boolean {
  const occasion = OCCASIONS.find((item) => item.id === id);
  if (!occasion) return false;
  if (occasion.match(product.tags)) return true;
  return occasion.categoryHint.test(product.categoryName);
}

type Props = {
  counts: Record<OccasionId, number>;
  active: OccasionId | null;
  onSelect: (id: OccasionId | null) => void;
};

export function StoreOccasions({ counts, active, onSelect }: Props) {
  return (
    <section aria-labelledby="ocasioes-titulo" className="mx-auto max-w-[1500px] px-4 pt-9 sm:px-6 lg:px-8">
      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#007A70]">Compre pelo seu objetivo</p>
        <h2 id="ocasioes-titulo" className="mt-1.5 text-2xl font-bold tracking-tight text-[#003641] sm:text-3xl">
          Qual momento você quer tornar especial?
        </h2>
      </div>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 xl:grid-cols-4">
        {OCCASIONS.map(({ id, title, detail, Icon: OccasionIcon, tone }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(isActive ? null : id)}
              className={cn(
                "group flex min-h-[118px] min-w-[16rem] snap-start items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-[0_3px_14px_rgba(0,54,65,0.04)] transition hover:-translate-y-0.5 hover:border-[#8FCFC8] hover:shadow-lg sm:min-w-0",
                isActive ? "border-[#007A70] ring-2 ring-[#007A70]/20" : "border-[#D7E5E3]",
              )}
            >
              <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl", tone)}>
                <OccasionIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-[#003641]">{title}</span>
                <span className="mt-0.5 block text-sm text-[#4D6869]">{detail}</span>
                <span className="mt-1 block text-xs font-medium text-[#007A70]">
                  {counts[id]} {counts[id] === 1 ? "produto" : "produtos"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
