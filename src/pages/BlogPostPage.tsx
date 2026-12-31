import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublishedBlogPost } from "@/hooks/usePublishedBlogPosts";

function ConteudoDoPost({ content }: { readonly content: string }) {
  // O conteúdo é texto simples com quebras de linha, escrito no admin.
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-foreground">
      {content.split(/\n{2,}/).map((paragrafo, indice) => (
        <p key={indice} className="whitespace-pre-line">{paragrafo}</p>
      ))}
    </div>
  );
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: post, isLoading, error } = usePublishedBlogPost(slug);

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (error || !post) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-foreground">Publicação não encontrada</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O endereço pode estar errado ou o post foi despublicado.
        </p>
        <Link to="/blog" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" /> Voltar para o blog
        </Link>
      </main>
    );
  }

  const data = post.published_at ? new Date(post.published_at) : null;

  return (
    <>
      <Helmet>
        <title>{post.title} · Blog Promo Brindes</title>
        {post.excerpt && <meta name="description" content={post.excerpt} />}
      </Helmet>
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <Link to="/blog" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Blog
        </Link>
        <article className="space-y-5">
          <header className="space-y-3">
            {post.category && <Badge variant="secondary">{post.category}</Badge>}
            <h1 className="font-display text-3xl font-bold text-foreground">{post.title}</h1>
            {data && !Number.isNaN(data.getTime()) && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                {format(data, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
              </p>
            )}
          </header>
          {post.featured_image_url && (
            <img src={post.featured_image_url} alt="" className="w-full rounded-xl object-cover" />
          )}
          <ConteudoDoPost content={post.content} />
        </article>
      </main>
    </>
  );
}
