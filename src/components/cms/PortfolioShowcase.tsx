import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import type { PortfolioItem } from '@/hooks/usePortfolioItems';

export const PORTFOLIO_VITRINE_KEY = 'portfolio-vitrine';

const COLUNAS = 'id, title, description, image_url, client_name, category, link_url, sort_order';
const LIMITE = 6;

/** Só cases ativos: é o que a policy de SELECT libera para visitante sem login. */
async function listarCasesAtivos(): Promise<PortfolioItem[]> {
  const { data, error } = await supabase
    .from('portfolio_items')
    .select(COLUNAS)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .limit(LIMITE);
  if (error) throw error;
  return (data ?? []) as PortfolioItem[];
}

function CartaoDoCase({ item }: { item: PortfolioItem }) {
  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-md">
      {item.image_url && (
        <img
          src={item.image_url}
          alt={item.title}
          loading="lazy"
          className="h-40 w-full object-cover"
        />
      )}
      <CardContent className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-tight">{item.title}</h3>
          {item.category && <Badge variant="secondary">{item.category}</Badge>}
        </div>
        {item.client_name && <p className="text-xs text-muted-foreground">{item.client_name}</p>}
        {item.description && (
          <p className="line-clamp-3 text-sm text-muted-foreground">{item.description}</p>
        )}
        {item.link_url && (
          <a
            href={item.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Ver case <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </CardContent>
    </Card>
  );
}

function EsqueletoDaVitrine() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((indice) => (
        <Skeleton key={indice} className="h-64 w-full rounded-xl" />
      ))}
    </div>
  );
}

/**
 * Vitrine de cases entregues, alimentada por `portfolio_items` (`/admin/cms` → Portfólio).
 * Sem case ativo a seção não é renderizada, para não deixar um bloco vazio na home.
 */
export function PortfolioShowcase() {
  const { data, isLoading, error } = useQuery({
    queryKey: [PORTFOLIO_VITRINE_KEY],
    queryFn: listarCasesAtivos,
  });

  if (isLoading) return <EsqueletoDaVitrine />;
  if (error || !data || data.length === 0) return null;

  return (
    <section aria-labelledby="portfolio-vitrine-titulo" className="space-y-4">
      <div>
        <h2 id="portfolio-vitrine-titulo" className="font-display text-2xl font-bold">
          Cases entregues
        </h2>
        <p className="text-sm text-muted-foreground">
          Projetos de brindes já produzidos para cooperativas Sicoob
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((item) => (
          <CartaoDoCase key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
