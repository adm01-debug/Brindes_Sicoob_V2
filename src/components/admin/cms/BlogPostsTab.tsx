import { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminDataTable, type Column } from '@/components/admin/common/AdminDataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useBlogPosts, type BlogPost, type SaveBlogPostInput } from '@/hooks/useBlogPosts';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { logAdminAction } from '@/utils/adminAudit';
import { BlogPostFormDialog } from './BlogPostFormDialog';

const SEM_CATEGORIA = '—';
const ENTIDADE = 'blog_posts';

function dataDoPost(post: BlogPost): string {
  return new Date(post.published_at ?? post.created_at).toLocaleDateString('pt-BR');
}

function colunasDoBlog(
  onEditar: (post: BlogPost) => void,
  onExcluir: (post: BlogPost) => void,
): Column<BlogPost>[] {
  return [
    { header: 'Título', accessorKey: 'title', sortable: true },
    {
      header: 'Categoria',
      accessorKey: 'category',
      cell: (row) => row.category ?? SEM_CATEGORIA,
      sortable: true,
    },
    {
      header: 'Situação',
      accessorKey: 'is_published',
      cell: (row) => (
        <Badge variant={row.is_published ? 'default' : 'secondary'}>
          {row.is_published ? 'Publicado' : 'Rascunho'}
        </Badge>
      ),
      sortable: true,
    },
    { header: 'Data', accessorKey: 'published_at', cell: (row) => dataDoPost(row) },
    {
      header: 'Ações',
      accessorKey: 'id',
      cell: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${row.title}`}
            onClick={() => onEditar(row)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive hover:bg-destructive/10"
            aria-label={`Excluir ${row.title}`}
            onClick={() => onExcluir(row)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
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
      <p className="font-medium">Não foi possível carregar os posts: {mensagem}</p>
      <p className="text-xs">
        Isto não é uma lista vazia: a consulta ao banco falhou e nada foi lido.
      </p>
      <Button variant="outline" size="sm" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

type MutacaoDeSalvar = ReturnType<typeof useBlogPosts>['savePost'];
type MutacaoDeExcluir = ReturnType<typeof useBlogPosts>['deletePost'];

async function gravarPost(
  savePost: MutacaoDeSalvar,
  input: SaveBlogPostInput,
  aoConcluir: () => void,
) {
  try {
    await savePost.mutateAsync(input);
    void logAdminAction({
      event_type: input.id ? 'UPDATE' : 'CREATE',
      entity_type: ENTIDADE,
      entity_id: input.id,
      metadata: { title: input.title, is_published: input.is_published },
    });
    aoConcluir();
  } catch {
    // O hook já exibe a mensagem do servidor e o formulário continua aberto.
  }
}

async function removerPost(deletePost: MutacaoDeExcluir, post: BlogPost) {
  const confirmado = await askConfirm({
    title: 'Excluir post?',
    description: `Você está prestes a excluir "${post.title}". Esta ação não pode ser desfeita.`,
    variant: 'destructive',
    confirmLabel: 'Excluir',
  });
  if (!confirmado) return;
  try {
    await deletePost.mutateAsync(post.id);
    void logAdminAction({
      event_type: 'DELETE',
      entity_type: ENTIDADE,
      entity_id: post.id,
      metadata: { title: post.title },
    });
  } catch {
    // O hook já exibe a mensagem do servidor.
  }
}

function useGestaoDePosts() {
  const { posts, isLoading, error, refetch, savePost, deletePost } = useBlogPosts();
  const [emEdicao, setEmEdicao] = useState<BlogPost | null>(null);
  const [aberto, setAberto] = useState(false);

  const abrirNovo = () => {
    setEmEdicao(null);
    setAberto(true);
  };

  const abrirEdicao = (post: BlogPost) => {
    setEmEdicao(post);
    setAberto(true);
  };

  return {
    posts,
    isLoading,
    error,
    refetch,
    emEdicao,
    aberto,
    setAberto,
    abrirNovo,
    abrirEdicao,
    salvar: (input: SaveBlogPostInput) => gravarPost(savePost, input, () => setAberto(false)),
    excluir: (post: BlogPost) => removerPost(deletePost, post),
    salvando: savePost.isPending,
  };
}

export function BlogPostsTab() {
  const gestao = useGestaoDePosts();

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Posts do Blog</CardTitle>
          <CardDescription>Publique notícias e conteúdos para as cooperativas</CardDescription>
        </div>
        <Button className="gap-2" onClick={gestao.abrirNovo}>
          <Plus className="h-4 w-4" /> Novo post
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
            data={gestao.posts ?? []}
            columns={colunasDoBlog(gestao.abrirEdicao, gestao.excluir)}
            isLoading={gestao.isLoading}
            searchPlaceholder="Buscar posts..."
            searchKey="title"
            emptyState="Nenhum post criado. Use “Novo post” para publicar a primeira notícia."
          />
        )}
      </CardContent>
      <BlogPostFormDialog
        open={gestao.aberto}
        post={gestao.emEdicao}
        isSaving={gestao.salvando}
        onOpenChange={gestao.setAberto}
        onSubmit={gestao.salvar}
      />
    </Card>
  );
}
