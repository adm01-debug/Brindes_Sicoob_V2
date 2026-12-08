import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type BlogPost = Tables<'blog_posts'>;

export const BLOG_POSTS_KEY = 'blog-posts';

export interface SaveBlogPostInput {
  id?: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  featured_image_url: string | null;
  is_published: boolean;
  published_at?: string | null;
}

/** Slug de URL a partir do título: sem acento, minúsculo e com hífens. */
export function gerarSlug(titulo: string): string {
  return titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function mensagemDeFalhaNoPost(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Seu perfil não tem permissão para criar ou editar posts do blog.';
  }
  if (codigo === '23505') {
    return 'Já existe um post com este endereço (slug). Mude o título ou o slug.';
  }
  return error instanceof Error ? error.message : 'Não foi possível salvar o post.';
}

async function listarPosts(): Promise<BlogPost[]> {
  const { data, error } = await supabase
    .from('blog_posts')
    .select('*')
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function camposGravaveis(input: SaveBlogPostInput) {
  return {
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    content: input.content,
    category: input.category,
    featured_image_url: input.featured_image_url,
    is_published: input.is_published,
    published_at: input.is_published ? (input.published_at ?? new Date().toISOString()) : null,
  };
}

async function salvarPost(input: SaveBlogPostInput): Promise<void> {
  const campos = camposGravaveis(input);
  if (input.id) {
    const { error } = await supabase.from('blog_posts').update(campos).eq('id', input.id);
    if (error) throw error;
    return;
  }
  const { data: autenticado } = await supabase.auth.getUser();
  const { error } = await supabase
    .from('blog_posts')
    .insert({ ...campos, author_id: autenticado?.user?.id ?? null });
  if (error) throw error;
}

async function excluirPost(id: string): Promise<void> {
  const { error } = await supabase.from('blog_posts').delete().eq('id', id);
  if (error) throw error;
}

export function useBlogPosts() {
  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: [BLOG_POSTS_KEY] });

  const query = useQuery({ queryKey: [BLOG_POSTS_KEY], queryFn: listarPosts });

  const savePost = useMutation({
    mutationFn: salvarPost,
    onSuccess: (_resultado, input) => {
      toast.success(input.id ? 'Post atualizado' : 'Post criado');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoPost(error)),
  });

  const deletePost = useMutation({
    mutationFn: excluirPost,
    onSuccess: () => {
      toast.success('Post excluído');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoPost(error)),
  });

  return {
    posts: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    savePost,
    deletePost,
  };
}
