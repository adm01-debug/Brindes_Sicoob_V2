import { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminDataTable, type Column } from '@/components/admin/common/AdminDataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  usePortfolioItems,
  type PortfolioItem,
  type SavePortfolioItemInput,
} from '@/hooks/usePortfolioItems';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { logAdminAction } from '@/utils/adminAudit';
import { PortfolioItemFormDialog } from './PortfolioItemFormDialog';

const SEM_VALOR = '—';
const ENTIDADE = 'portfolio_items';

function MiniaturaDoCase({ item }: { item: PortfolioItem }) {
  if (!item.image_url) return <span className="text-muted-foreground">{SEM_VALOR}</span>;
  return (
    <img
      src={item.image_url}
      alt={item.title}
      loading="lazy"
      className="h-10 w-16 rounded object-cover"
    />
  );
}

function AcoesDoCase({
  item,
  onEditar,
  onExcluir,
}: {
  item: PortfolioItem;
  onEditar: (item: PortfolioItem) => void;
  onExcluir: (item: PortfolioItem) => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Editar ${item.title}`}
        onClick={() => onEditar(item)}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive hover:bg-destructive/10"
        aria-label={`Excluir ${item.title}`}
        onClick={() => onExcluir(item)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function colunasDoPortfolio(
  onEditar: (item: PortfolioItem) => void,
  onExcluir: (item: PortfolioItem) => void,
): Column<PortfolioItem>[] {
  return [
    { header: 'Imagem', accessorKey: 'image_url', cell: (row) => <MiniaturaDoCase item={row} /> },
    { header: 'Título', accessorKey: 'title', sortable: true },
    {
      header: 'Cliente',
      accessorKey: 'client_name',
      cell: (row) => row.client_name ?? SEM_VALOR,
      sortable: true,
    },
    {
      header: 'Categoria',
      accessorKey: 'category',
      cell: (row) => row.category ?? SEM_VALOR,
      sortable: true,
    },
    { header: 'Ordem', accessorKey: 'sort_order', sortable: true },
    {
      header: 'Situação',
      accessorKey: 'is_active',
      cell: (row) => (
        <Badge variant={row.is_active ? 'default' : 'secondary'}>
          {row.is_active ? 'Na vitrine' : 'Oculto'}
        </Badge>
      ),
      sortable: true,
    },
    {
      header: 'Ações',
      accessorKey: 'id',
      cell: (row) => <AcoesDoCase item={row} onEditar={onEditar} onExcluir={onExcluir} />,
    },
  ];
}

function FalhaDeLeitura({
  mensagem,
  onTentarDeNovo,
}: {
  mensagem: string;
  onTentarDeNovo: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center text-sm text-destructive"
    >
      <AlertCircle className="h-5 w-5" />
      <p className="font-medium">Não foi possível carregar o portfólio: {mensagem}</p>
      <p className="text-xs">
        Isto não é uma lista vazia: a consulta ao banco falhou e nada foi lido.
      </p>
      <Button variant="outline" size="sm" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

type MutacaoDeSalvar = ReturnType<typeof usePortfolioItems>['saveItem'];
type MutacaoDeExcluir = ReturnType<typeof usePortfolioItems>['deleteItem'];

async function gravarCase(
  saveItem: MutacaoDeSalvar,
  input: SavePortfolioItemInput,
  aoConcluir: () => void,
) {
  try {
    await saveItem.mutateAsync(input);
    void logAdminAction({
      event_type: input.id ? 'UPDATE' : 'CREATE',
      entity_type: ENTIDADE,
      entity_id: input.id,
      metadata: { title: input.title, is_active: input.is_active },
    });
    aoConcluir();
  } catch {
    // O hook já exibe a mensagem do servidor e o formulário continua aberto.
  }
}

async function removerCase(deleteItem: MutacaoDeExcluir, item: PortfolioItem) {
  const confirmado = await askConfirm({
    title: 'Excluir case?',
    description: `Você está prestes a excluir "${item.title}". Esta ação não pode ser desfeita.`,
    variant: 'destructive',
    confirmLabel: 'Excluir',
  });
  if (!confirmado) return;
  try {
    await deleteItem.mutateAsync(item.id);
    void logAdminAction({
      event_type: 'DELETE',
      entity_type: ENTIDADE,
      entity_id: item.id,
      metadata: { title: item.title },
    });
  } catch {
    // O hook já exibe a mensagem do servidor.
  }
}

function useGestaoDePortfolio() {
  const { items, isLoading, error, refetch, saveItem, deleteItem } = usePortfolioItems();
  const [emEdicao, setEmEdicao] = useState<PortfolioItem | null>(null);
  const [aberto, setAberto] = useState(false);

  const abrirNovo = () => {
    setEmEdicao(null);
    setAberto(true);
  };

  const abrirEdicao = (item: PortfolioItem) => {
    setEmEdicao(item);
    setAberto(true);
  };

  return {
    items,
    isLoading,
    error,
    refetch,
    emEdicao,
    aberto,
    setAberto,
    abrirNovo,
    abrirEdicao,
    salvar: (input: SavePortfolioItemInput) => gravarCase(saveItem, input, () => setAberto(false)),
    excluir: (item: PortfolioItem) => removerCase(deleteItem, item),
    salvando: saveItem.isPending,
  };
}

export function PortfolioItemsTab() {
  const gestao = useGestaoDePortfolio();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Portfólio</CardTitle>
          <CardDescription>
            Cases entregues que aparecem na vitrine da página inicial
          </CardDescription>
        </div>
        <Button className="gap-2" onClick={gestao.abrirNovo}>
          <Plus className="h-4 w-4" /> Novo case
        </Button>
      </CardHeader>
      <CardContent>
        {gestao.error ? (
          <FalhaDeLeitura
            mensagem={gestao.error instanceof Error ? gestao.error.message : 'erro desconhecido'}
            onTentarDeNovo={() => void gestao.refetch()}
          />
        ) : (
          <AdminDataTable
            data={gestao.items ?? []}
            columns={colunasDoPortfolio(gestao.abrirEdicao, gestao.excluir)}
            isLoading={gestao.isLoading}
            searchPlaceholder="Buscar cases..."
            searchKey="title"
            emptyState="Nenhum case cadastrado. Use “Novo case” para montar a vitrine."
          />
        )}
      </CardContent>
      <PortfolioItemFormDialog
        open={gestao.aberto}
        item={gestao.emEdicao}
        isSaving={gestao.salvando}
        onOpenChange={gestao.setAberto}
        onSubmit={gestao.salvar}
      />
    </Card>
  );
}
