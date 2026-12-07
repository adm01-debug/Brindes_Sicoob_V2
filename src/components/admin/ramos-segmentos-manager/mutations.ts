/**
 * Mutations de manutenção da taxonomia de ramos/segmentos.
 * Concentra o payload e evita repetir a mesma regra nos dois diálogos.
 */
import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
  useCreateRamoAtividade, useDeleteRamoAtividade, useToggleRamoAtividade, useUpdateRamoAtividade,
} from "@/hooks/useRamoAtividade";
import {
  useCreateSegmento, useDeleteSegmento, useToggleSegmento, useUpdateSegmento,
} from "@/hooks/useRamoAtividadeFilho";
import { toRamoSlug } from "@/lib/admin/ramos-slug";
import type { RamoAtividade, RamoAtividadeFilho } from "@/types/ramo-atividade";
import type { RamoFormValues, SegmentoFormValues } from "./types";

function toOrdem(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function useRamoMutations() {
  const create = useCreateRamoAtividade();
  const update = useUpdateRamoAtividade();
  const remove = useDeleteRamoAtividade();
  const toggle = useToggleRamoAtividade();
  const [submitting, setSubmitting] = useState(false);

  const salvar = useCallback(
    async (values: RamoFormValues, editing: RamoAtividade | null) => {
      setSubmitting(true);
      try {
        const payload = {
          nome: values.nome.trim(),
          slug: editing?.slug ?? toRamoSlug(values.nome),
          descricao: values.descricao.trim() || null,
          icone: values.icone.trim() || "building-2",
          cor: values.cor || "#0f172a",
          ordem: toOrdem(values.ordem),
          ativo: values.ativo,
        };
        if (editing) await update.mutateAsync({ id: editing.id, ...payload });
        else await create.mutateAsync(payload);
        return true;
      } catch {
        toast.error("Não foi possível salvar o ramo.");
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [create, update]
  );

  return {
    salvar,
    excluir: (id: string) => remove.mutate(id),
    alternarAtivo: (ramo: RamoAtividade) => toggle.mutate({ id: ramo.id, ativo: !ramo.ativo }),
    submitting,
  };
}

export function useSegmentoMutations() {
  const create = useCreateSegmento();
  const update = useUpdateSegmento();
  const remove = useDeleteSegmento();
  const toggle = useToggleSegmento();
  const [submitting, setSubmitting] = useState(false);

  const salvar = useCallback(
    async (values: SegmentoFormValues, ramoId: string, editing: RamoAtividadeFilho | null) => {
      setSubmitting(true);
      try {
        const payload = {
          ramo_atividade_id: ramoId,
          nome: values.nome.trim(),
          slug: editing?.slug ?? toRamoSlug(values.nome),
          descricao: values.descricao.trim() || null,
          icone: values.icone.trim() || null,
          ordem: toOrdem(values.ordem),
          ativo: values.ativo,
        };
        if (editing) await update.mutateAsync({ id: editing.id, ...payload });
        else await create.mutateAsync(payload);
        return true;
      } catch {
        toast.error("Não foi possível salvar o segmento.");
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [create, update]
  );

  return {
    salvar,
    excluir: (id: string) => remove.mutate(id),
    alternarAtivo: (segmento: RamoAtividadeFilho) => toggle.mutate({ id: segmento.id, ativo: !segmento.ativo }),
    submitting,
  };
}
