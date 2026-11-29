import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageSEO } from "@/components/seo/PageSEO";
import {
  useIndustryRecommendationMutations,
  type RecommendationDraft,
} from "@/hooks/bi/useIndustryRecommendationMutations";
import { useIndustryRecommendations } from "@/hooks/bi/useIndustryRecommendations";
import { INDUSTRY_RECOMMENDATIONS } from "@/lib/bi/industryRecommendations";

/**
 * Curadoria de recomendações por ramo (ADM-39). Antes era uma constante no
 * código: mudar a sugestão de um setor exigia deploy. Aqui o admin edita,
 * e o BI passa a ler da tabela.
 */
const VAZIO: RecommendationDraft = {
  ramo: "",
  aliases: [],
  categories: [],
  rationale: "",
  suggestedProducts: [],
};

const listaDeTexto = (v: string) => v.split(",").map((s) => s.trim()).filter(Boolean);
const textoDeLista = (v: readonly string[]) => v.join(", ");

function RecommendationCard({ rec, onSave, onRemove }: {
  readonly rec: RecommendationDraft & { id: string };
  readonly onSave: (draft: RecommendationDraft) => void;
  readonly onRemove: () => void;
}) {
  const [draft, setDraft] = useState<RecommendationDraft>(rec);
  const alterado = JSON.stringify(draft) !== JSON.stringify(rec);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{rec.ramo}</CardTitle>
            <CardDescription>{rec.suggestedProducts.length} produto(s) sugerido(s)</CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remover curadoria de ${rec.ramo}`}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor={`ramo-${rec.id}`}>Ramo</Label>
            <Input id={`ramo-${rec.id}`} value={draft.ramo} onChange={(e) => setDraft({ ...draft, ramo: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`alias-${rec.id}`}>Apelidos (separados por vírgula)</Label>
            <Input id={`alias-${rec.id}`} value={textoDeLista(draft.aliases)} onChange={(e) => setDraft({ ...draft, aliases: listaDeTexto(e.target.value) })} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`cat-${rec.id}`}>Categorias (separadas por vírgula)</Label>
          <Input id={`cat-${rec.id}`} value={textoDeLista(draft.categories)} onChange={(e) => setDraft({ ...draft, categories: listaDeTexto(e.target.value) })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`rat-${rec.id}`}>Por que este ramo compra assim</Label>
          <Textarea id={`rat-${rec.id}`} rows={2} value={draft.rationale} onChange={(e) => setDraft({ ...draft, rationale: e.target.value })} />
        </div>

        <div className="space-y-2">
          <Label>Produtos sugeridos</Label>
          {draft.suggestedProducts.map((p, index) => (
            <div key={`${rec.id}-${index}`} className="rounded-lg border p-2.5 space-y-2">
              <div className="flex gap-2">
                <Input
                  aria-label={`Nome do produto ${index + 1}`}
                  placeholder="Nome do produto"
                  value={p.name}
                  onChange={(e) => {
                    const next = [...draft.suggestedProducts];
                    next[index] = { ...p, name: e.target.value };
                    setDraft({ ...draft, suggestedProducts: next });
                  }}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover produto ${index + 1}`}
                  onClick={() => setDraft({ ...draft, suggestedProducts: draft.suggestedProducts.filter((_, i) => i !== index) })}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input aria-label={`Categoria ${index + 1}`} placeholder="Categoria" value={p.category} onChange={(e) => {
                  const next = [...draft.suggestedProducts];
                  next[index] = { ...p, category: e.target.value };
                  setDraft({ ...draft, suggestedProducts: next });
                }} />
                <Input aria-label={`Preço mínimo ${index + 1}`} type="number" placeholder="De R$" value={p.priceFrom} onChange={(e) => {
                  const next = [...draft.suggestedProducts];
                  next[index] = { ...p, priceFrom: Number(e.target.value) || 0 };
                  setDraft({ ...draft, suggestedProducts: next });
                }} />
                <Input aria-label={`Preço máximo ${index + 1}`} type="number" placeholder="Até R$" value={p.priceTo} onChange={(e) => {
                  const next = [...draft.suggestedProducts];
                  next[index] = { ...p, priceTo: Number(e.target.value) || 0 };
                  setDraft({ ...draft, suggestedProducts: next });
                }} />
              </div>
              <Input aria-label={`Motivo ${index + 1}`} placeholder="Motivo da sugestão" value={p.reason} onChange={(e) => {
                const next = [...draft.suggestedProducts];
                next[index] = { ...p, reason: e.target.value };
                setDraft({ ...draft, suggestedProducts: next });
              }} />
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDraft({
              ...draft,
              suggestedProducts: [...draft.suggestedProducts, { name: "", category: "", priceFrom: 0, priceTo: 0, reason: "" }],
            })}
          >
            <Plus className="h-4 w-4 mr-1" /> Adicionar produto
          </Button>
        </div>

        <Button disabled={!alterado || !draft.ramo.trim()} onClick={() => onSave(draft)}>
          <Save className="h-4 w-4 mr-1" /> Salvar
        </Button>
      </CardContent>
    </Card>
  );
}

export default function AdminRecomendacoesRamoPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["industry-recommendations", "admin"],
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: rows, error } = await supabase
        .from("industry_recommendations")
        .select("id, ramo, aliases, categories, rationale, industry_recommendation_products(name, category, price_from, price_to, reason, position)")
        .order("ramo");
      if (error) throw error;
      return (rows ?? []).map((r) => ({
        id: r.id,
        ramo: r.ramo,
        aliases: r.aliases ?? [],
        categories: r.categories ?? [],
        rationale: r.rationale ?? "",
        suggestedProducts: [...(r.industry_recommendation_products ?? [])]
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          .map((p) => ({
            name: p.name,
            category: p.category ?? "",
            priceFrom: Number(p.price_from) || 0,
            priceTo: Number(p.price_to) || 0,
            reason: p.reason ?? "",
          })),
      }));
    },
  });

  const { upsert, remove, seed } = useIndustryRecommendationMutations();
  const { usandoFallback } = useIndustryRecommendations(null);
  const [novo, setNovo] = useState<RecommendationDraft | null>(null);

  const salvar = async (draft: RecommendationDraft, id?: string) => {
    try {
      await upsert.mutateAsync({ id, draft });
      toast.success(id ? "Curadoria atualizada" : "Curadoria criada");
      setNovo(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <PageSEO title="Recomendações por ramo" description="Curadoria de produtos sugeridos por setor no BI" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Recomendações por ramo
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            O que o comercial vê como "sugestão do especialista" no BI, por setor do cliente.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={seed.isPending} onClick={() => seed.mutate(INDUSTRY_RECOMMENDATIONS, {
            onSuccess: (n) => toast.success(n > 0 ? `${n} curadorias importadas do padrão` : "Já existem curadorias cadastradas"),
            onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao importar"),
          })}>
            Importar curadoria padrão
          </Button>
          <Button onClick={() => setNovo({ ...VAZIO })}><Plus className="h-4 w-4 mr-1" /> Novo ramo</Button>
        </div>
      </div>

      {usandoFallback && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="p-4 text-sm">
            A tabela está vazia — o BI hoje usa a curadoria padrão do código. Use <strong>Importar curadoria padrão</strong> para começar a editar.
          </CardContent>
        </Card>
      )}

      {isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>}
      {isError && <p className="text-sm text-destructive">Não foi possível carregar as curadorias.</p>}

      {novo && (
        <Card className="border-primary/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Novo ramo</CardTitle>
            <CardDescription>Crie a curadoria que o BI vai usar para este setor</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input placeholder="Nome do ramo" value={novo.ramo} onChange={(e) => setNovo({ ...novo, ramo: e.target.value })} />
            <Input placeholder="Apelidos separados por vírgula" onChange={(e) => setNovo({ ...novo, aliases: listaDeTexto(e.target.value) })} />
            <Input placeholder="Categorias separadas por vírgula" onChange={(e) => setNovo({ ...novo, categories: listaDeTexto(e.target.value) })} />
            <Textarea rows={2} placeholder="Por que este ramo compra assim" onChange={(e) => setNovo({ ...novo, rationale: e.target.value })} />
            <div className="flex gap-2">
              <Button disabled={!novo.ramo.trim() || upsert.isPending} onClick={() => salvar(novo)}>
                <Save className="h-4 w-4 mr-1" /> Criar
              </Button>
              <Button variant="ghost" onClick={() => setNovo(null)}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2">
        <Badge variant="outline">{data?.length ?? 0} ramo(s) cadastrado(s)</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {(data ?? []).map((rec) => (
          <RecommendationCard
            key={rec.id}
            rec={rec}
            onSave={(draft) => salvar(draft, rec.id)}
            onRemove={() => {
              if (!window.confirm(`Remover a curadoria de "${rec.ramo}"? O BI volta a usar o padrão para este setor.`)) return;
              remove.mutate(rec.id, {
                onSuccess: () => toast.success("Curadoria removida"),
                onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao remover"),
              });
            }}
          />
        ))}
      </div>
    </div>
  );
}
