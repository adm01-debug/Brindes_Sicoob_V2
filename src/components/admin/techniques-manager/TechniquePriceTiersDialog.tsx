/**
 * Faixas de preço oficiais da técnica, lidas de `customization_price_tables`
 * pelo `PriceTableRepository`. A tela de técnicas mostrava só setup/manuseio e
 * quantidade mínima; as faixas (que definem o preço unitário real) ficavam
 * escondidas no catálogo de origem.
 */
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { PriceTableRepository } from '@/lib/personalization/repositories/priceTable.repository';
import { formatCurrency } from '@/lib/format';

export interface TechniquePriceTiersTarget {
  id: string;
  nome: string;
}

/** Conteúdo do diálogo separado: o pai só orquestra estado, sem ramificar. */
function FaixasConteudo({
  tabelas,
  isLoading,
  isError,
}: {
  tabelas: Awaited<ReturnType<typeof PriceTableRepository.findByTechniqueName>>;
  isLoading: boolean;
  isError: boolean;
}) {
  if (isLoading) {
    return (
      <div className="space-y-2" data-testid="faixas-carregando">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-destructive" data-testid="faixas-erro">
        Não foi possível ler as faixas no catálogo de origem.
      </p>
    );
  }
  if (tabelas.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="faixas-vazio">
        Nenhuma tabela ativa para esta técnica.
      </p>
    );
  }
  return (
    <div className="space-y-5" data-testid="faixas-tabelas">
      {tabelas.map((tabela) => (
        <div key={tabela.id} className="rounded-lg border p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono">{tabela.codigoTabelaOpcao}</Badge>
            {tabela.maxCores !== null && <Badge variant="secondary">até {tabela.maxCores} cores</Badge>}
            {tabela.precoPorCor && <Badge variant="secondary">cobra por cor</Badge>}
            {tabela.precoPorArea && <Badge variant="secondary">cobra por área</Badge>}
            <span className="text-xs text-muted-foreground">
              setup {formatCurrency(tabela.precoSetup)} · manuseio {formatCurrency(tabela.precoManuseio)}
            </span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1">Faixa</th>
                <th className="py-1">A partir de</th>
                <th className="py-1">Preço unitário</th>
                <th className="py-1">Prazo</th>
              </tr>
            </thead>
            <tbody>
              {tabela.faixas.map((faixa) => (
                <tr key={faixa.faixa} className="border-t">
                  <td className="py-1">{faixa.faixa}</td>
                  <td className="py-1">{faixa.quantidadeMinima.toLocaleString('pt-BR')} un.</td>
                  <td className="py-1 font-medium">{formatCurrency(faixa.precoUnitario)}</td>
                  <td className="py-1 text-muted-foreground">
                    {faixa.slaDias ? `${faixa.slaDias} dias` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

export function TechniquePriceTiersDialog({
  tecnica,
  onOpenChange,
}: {
  tecnica: TechniquePriceTiersTarget | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: tabelas = [], isLoading, isError } = useQuery({
    queryKey: ['technique-price-tiers', tecnica?.nome],
    enabled: Boolean(tecnica?.nome),
    staleTime: 5 * 60 * 1000,
    queryFn: () => PriceTableRepository.findByTechniqueName(tecnica?.nome ?? ''),
  });

  return (
    <Dialog open={Boolean(tecnica)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Faixas de preço — {tecnica?.nome}</DialogTitle>
          <DialogDescription>
            Preço unitário oficial por quantidade, com setup e manuseio da tabela do catálogo Promobrind.
          </DialogDescription>
        </DialogHeader>

        <FaixasConteudo tabelas={tabelas} isLoading={isLoading} isError={isError} />
      </DialogContent>
    </Dialog>
  );
}
