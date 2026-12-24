import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { BlogPost } from "@/hooks/useBlogPosts";

/**
 * Leitura pública do blog. A RLS de `blog_posts` libera `is_published = true`
 * para anônimo; aqui só não pedimos post sem data de publicação, que é rascunho
 * agendado e não deve aparecer na listagem.
 */
async function listarPublicados(): Promise<BlogPost[]> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("is_published", true)
    .not("published_at", "is", null)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

async function buscarPorSlug(slug: string): Promise<BlogPost | null> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export const PUBLISHED_BLOG_KEY = "blog-posts-publicados";

export function usePublishedBlogPosts() {
  return useQuery({ queryKey: [PUBLISHED_BLOG_KEY], queryFn: listarPublicados });
}

export function usePublishedBlogPost(slug: string | undefined) {
  return useQuery({
    queryKey: [PUBLISHED_BLOG_KEY, "slug", slug],
    queryFn: () => buscarPorSlug(slug ?? ""),
    enabled: Boolean(slug),
  });
}
