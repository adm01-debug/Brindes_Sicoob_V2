import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, Newspaper } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublishedBlogPosts } from "@/hooks/usePublishedBlogPosts";
import type { BlogPost } from "@/hooks/useBlogPosts";

function dataDePublicacao(post: BlogPost): string {
  if (!post.published_at) return "";
  const data = new Date(post.published_at);
  return Number.isNaN(data.getTime()) ? "" : format(data, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

function CartaoDoPost({ post }: { readonly post: BlogPost }) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card transition-colors hover:border-primary/40"
    >
      {post.featured_image_url && (
        <img
          src={post.featured_image_url}
          alt=""
          loading="lazy"
          className="h-44 w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        {post.category && <Badge variant="secondary" className="self-start">{post.category}</Badge>}
        <h2 className="font-display text-lg font-semibold text-foreground group-hover:text-primary">
          {post.title}
        </h2>
        {post.excerpt && <p className="line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>}
        <span className="mt-auto flex items-center gap-1.5 pt-2 text-xs text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" /> {dataDePublicacao(post)}
        </span>
      </div>
    </Link>
  );
}

function EstadoVazio() {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <Newspaper className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Ainda não há publicações.</p>
    </div>
  );
}

export default function BlogPage() {
  const { data, isLoading, error } = usePublishedBlogPosts();
  const posts = data ?? [];

  return (
    <>
      <Helmet>
        <title>Blog · Promo Brindes</title>
        <meta name="description" content="Cases, novidades e conteúdo sobre brindes corporativos." />
      </Helmet>
      <main className="mx-auto w-full max-w-5xl px-4 py-10">
        <header className="mb-8 space-y-2">
          <h1 className="font-display text-3xl font-bold text-foreground">Blog</h1>
          <p className="text-sm text-muted-foreground">Cases, novidades e conteúdo sobre brindes corporativos.</p>
        </header>

        {isLoading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
          </div>
        )}
        {error && <p className="text-sm text-destructive">Não foi possível carregar as publicações.</p>}
        {!isLoading && !error && posts.length === 0 && <EstadoVazio />}
        {posts.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => <CartaoDoPost key={post.id} post={post} />)}
          </div>
        )}
      </main>
    </>
  );
}
