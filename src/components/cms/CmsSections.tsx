/**
 * CmsSections — renderiza as seções livres do CMS na página pública.
 *
 * ADM-26: as abas SEO e Visual do CMS já eram aplicadas no app, mas 'Seções'
 * gravava em `cms_sections` e **nada** lia de volta: o marketing criava bloco
 * de texto e o site não mudava. Aqui as seções ativas são lidas em ordem e
 * renderizadas; sem seção ativa o componente não ocupa espaço na página.
 *
 * Conteúdo vem de administrador, então `html` passa por sanitização — HTML
 * livre não vira `<script>` na página de quem compra.
 */
import { useQuery } from "@tanstack/react-query";
import type { ReactElement } from "react";
import DOMPurify from "dompurify";
import { supabase } from "@/integrations/supabase/client";

export interface CmsSectionRow {
  id: string;
  name: string;
  type: string;
  content: Record<string, unknown> | null;
  sort_order: number | null;
}

function texto(conteudo: Record<string, unknown>, chave: string): string | null {
  const valor = conteudo[chave];
  return typeof valor === "string" && valor.trim().length > 0 ? valor : null;
}

export async function listarSecoesAtivas(): Promise<CmsSectionRow[]> {
  const { data, error } = await supabase
    .from("cms_sections")
    .select("id, name, type, content, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) {
    // Página comercial nunca cai por causa do CMS: fica sem as seções.
    return [];
  }
  return (data ?? []) as CmsSectionRow[];
}

function CorpoDaSecao({ corpo, html }: { corpo: string | null; html: boolean }): ReactElement | null {
  if (!corpo) return null;
  if (!html) return <p className="mt-4 whitespace-pre-line text-foreground/90">{corpo}</p>;
  return (
    <div
      className="prose prose-sm mt-4 max-w-none"
      // Sanitizado: HTML vem de administrador, mas não pode virar `<script>`.
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(corpo) }}
    />
  );
}

export function CmsSection({ secao }: { secao: CmsSectionRow }): ReactElement {
  const conteudo = (secao.content ?? {}) as Record<string, unknown>;
  const titulo = texto(conteudo, "title");
  const subtitulo = texto(conteudo, "subtitle");
  const corpo = texto(conteudo, "body");
  const imagem = texto(conteudo, "image_url");
  const linkUrl = texto(conteudo, "link_url");
  const linkTexto = texto(conteudo, "link_text");
  const ehHtml = secao.type === "html";

  return (
    <section
      aria-label={titulo ?? secao.name}
      data-cms-section={secao.name}
      className="mx-auto w-full max-w-5xl px-4 py-10"
    >
      {imagem && (
        <img src={imagem} alt={titulo ?? secao.name} loading="lazy" className="mb-6 w-full rounded-2xl object-cover" />
      )}
      {titulo && <h2 className="text-2xl font-semibold text-foreground">{titulo}</h2>}
      {subtitulo && <p className="mt-1 text-muted-foreground">{subtitulo}</p>}
      <CorpoDaSecao corpo={corpo} html={ehHtml} />
      {linkUrl && linkTexto && (
        <a href={linkUrl} className="mt-4 inline-block text-primary underline underline-offset-4">
          {linkTexto}
        </a>
      )}
    </section>
  );
}

export function CmsSections(): ReactElement | null {
  const { data } = useQuery({
    queryKey: ["cms-sections-ativas"],
    queryFn: listarSecoesAtivas,
    staleTime: 5 * 60_000,
  });

  if (!data || data.length === 0) return null;

  return (
    <div data-cms-sections>
      {data.map((secao) => (
        <CmsSection key={secao.id} secao={secao} />
      ))}
    </div>
  );
}