/**
 * Base local de produtos (`public.local_products`): o que a importação em massa
 * gravou no banco oficial. O catálogo mestre segue somente leitura na aba Produtos.
 */
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertCircle, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency } from '@/lib/format';
import {
  LOCAL_PRODUCTS_LIST_LIMIT,
  deleteLocalProduct,
  listLocalProducts,
  type LocalProduct,
} from '@/lib/local-products';

export const LOCAL_PRODUCTS_QUERY_KEY = ['local-products'] as const;
const IMPORT_PATH = '/admin/cadastros/produtos/novo?tab=bulk';

function DeleteButton({ product }: { product: LocalProduct }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteLocalProduct(product.id),
    onSuccess: () => {
      toast.success(`"${product.name}" removido da base local`);
      void queryClient.invalidateQueries({ queryKey: LOCAL_PRODUCTS_QUERY_KEY });
    },
    onError: (error: Error) => toast.error(`Não foi possível remover: ${error.message}`),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Remover ${product.sku}`} disabled={remove.isPending}>
          {remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover {product.sku}?</AlertDialogTitle>
          <AlertDialogDescription>
            O produto sai da base local. O catálogo mestre não é alterado.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => remove.mutate()}>Remover</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function LocalProductsTable({ products }: { products: LocalProduct[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>SKU</TableHead>
          <TableHead>Nome</TableHead>
          <TableHead className="text-right">Preço</TableHead>
          <TableHead className="text-right">Estoque</TableHead>
          <TableHead>Situação</TableHead>
          <TableHead className="w-12">
            <span className="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id}>
            <TableCell className="font-mono text-xs">{product.sku}</TableCell>
            <TableCell>{product.name}</TableCell>
            <TableCell className="text-right">{formatCurrency(product.sale_price)}</TableCell>
            <TableCell className="text-right">{product.stock_quantity}</TableCell>
            <TableCell>
              <Badge variant={product.is_active ? 'default' : 'secondary'}>
                {product.is_active ? 'Ativo' : 'Inativo'}
              </Badge>
            </TableCell>
            <TableCell>
              <DeleteButton product={product} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function LocalProductsBody({ query }: { query: ReturnType<typeof useLocalProducts> }) {
  if (query.isLoading) {
    return (
      <div className="space-y-2" data-testid="local-products-loading">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert variant="destructive" role="alert">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Não foi possível carregar a base local</AlertTitle>
        <AlertDescription className="flex items-center gap-3">
          {query.error instanceof Error ? query.error.message : 'Erro desconhecido'}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!query.data?.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhum produto na base local. Use "Importar planilha" para gravar os primeiros.
      </p>
    );
  }
  return (
    <>
      {query.data.length >= LOCAL_PRODUCTS_LIST_LIMIT && (
        <p className="text-xs text-muted-foreground" role="status">
          Mostrando os {LOCAL_PRODUCTS_LIST_LIMIT} produtos mais recentes da base local.
        </p>
      )}
      <LocalProductsTable products={query.data} />
    </>
  );
}

function useLocalProducts() {
  // Sem cache longo: a importação grava em outra tela e a aba precisa refletir na hora.
  return useQuery({
    queryKey: LOCAL_PRODUCTS_QUERY_KEY,
    queryFn: listLocalProducts,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function LocalProductsManager() {
  const query = useLocalProducts();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Produtos gravados pela importação em massa. Não alteram o catálogo mestre.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => void query.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </Button>
          <Button asChild size="sm" className="gap-2">
            <Link to={IMPORT_PATH}>
              <Upload className="h-4 w-4" />
              Importar planilha
            </Link>
          </Button>
        </div>
      </div>
      <LocalProductsBody query={query} />
    </div>
  );
}
