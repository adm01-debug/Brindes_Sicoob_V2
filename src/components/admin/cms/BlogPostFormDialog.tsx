import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { gerarSlug, type BlogPost, type SaveBlogPostInput } from '@/hooks/useBlogPosts';

export const CATEGORIAS_DO_BLOG = [
  'Notícias',
  'Cooperativismo',
  'Brindes',
  'Campanhas',
  'Institucional',
] as const;

interface BlogPostFormDialogProps {
  open: boolean;
  post: BlogPost | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: SaveBlogPostInput) => Promise<void>;
}

interface EstadoDoFormulario {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  featuredImageUrl: string;
  isPublished: boolean;
}

const FORMULARIO_VAZIO: EstadoDoFormulario = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  category: '',
  featuredImageUrl: '',
  isPublished: false,
};

function valoresDoPost(post: BlogPost | null): EstadoDoFormulario {
  if (!post) return FORMULARIO_VAZIO;
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt ?? '',
    content: post.content,
    category: post.category ?? '',
    featuredImageUrl: post.featured_image_url ?? '',
    isPublished: Boolean(post.is_published),
  };
}

function textoOuNulo(valor: string): string | null {
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

function useFormularioDePost(post: BlogPost | null, open: boolean) {
  const [valores, setValores] = useState<EstadoDoFormulario>(() => valoresDoPost(post));

  useEffect(() => {
    if (open) setValores(valoresDoPost(post));
  }, [open, post]);

  const mudarTitulo = (title: string) => {
    setValores((atual) => ({
      ...atual,
      title,
      slug:
        atual.slug === gerarSlug(atual.title) || atual.slug === '' ? gerarSlug(title) : atual.slug,
    }));
  };

  const campo = <C extends keyof EstadoDoFormulario>(chave: C, valor: EstadoDoFormulario[C]) =>
    setValores((atual) => ({ ...atual, [chave]: valor }));

  const valido = valores.title.trim().length > 0 && valores.content.trim().length > 0;

  const payload = (): SaveBlogPostInput => ({
    id: post?.id,
    title: valores.title.trim(),
    slug: gerarSlug(valores.slug) || gerarSlug(valores.title),
    excerpt: textoOuNulo(valores.excerpt),
    content: valores.content.trim(),
    category: textoOuNulo(valores.category),
    featured_image_url: textoOuNulo(valores.featuredImageUrl),
    is_published: valores.isPublished,
    published_at: post?.published_at ?? null,
  });

  return { valores, mudarTitulo, campo, valido, payload };
}

type ChaveDeTexto = 'title' | 'slug' | 'excerpt' | 'content' | 'featuredImageUrl';

interface DefinicaoDeCampo {
  chave: ChaveDeTexto;
  id: string;
  label: string;
  multilinha?: boolean;
  placeholder?: string;
  className?: string;
}

const CAMPOS_DE_TEXTO: readonly DefinicaoDeCampo[] = [
  { chave: 'title', id: 'blog-title', label: 'Título' },
  {
    chave: 'slug',
    id: 'blog-slug',
    label: 'Endereço (slug)',
    placeholder: 'gerado-a-partir-do-titulo',
  },
  { chave: 'excerpt', id: 'blog-excerpt', label: 'Resumo', multilinha: true },
  {
    chave: 'content',
    id: 'blog-content',
    label: 'Conteúdo',
    multilinha: true,
    className: 'min-h-[180px]',
  },
  {
    chave: 'featuredImageUrl',
    id: 'blog-image',
    label: 'URL da imagem de destaque',
    placeholder: 'https://...',
  },
];

function CampoDeTexto({
  definicao,
  valor,
  onChange,
}: {
  definicao: DefinicaoDeCampo;
  valor: string;
  onChange: (valor: string) => void;
}) {
  const Componente = definicao.multilinha ? Textarea : Input;
  return (
    <div className="grid gap-2">
      <Label htmlFor={definicao.id}>{definicao.label}</Label>
      <Componente
        id={definicao.id}
        className={definicao.className}
        placeholder={definicao.placeholder}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function CamposDeTexto({
  valores,
  mudarTitulo,
  campo,
}: {
  valores: EstadoDoFormulario;
  mudarTitulo: (valor: string) => void;
  campo: (chave: keyof EstadoDoFormulario, valor: string) => void;
}) {
  return (
    <>
      {CAMPOS_DE_TEXTO.map((definicao) => (
        <CampoDeTexto
          key={definicao.id}
          definicao={definicao}
          valor={valores[definicao.chave]}
          onChange={(valor) =>
            definicao.chave === 'title' ? mudarTitulo(valor) : campo(definicao.chave, valor)
          }
        />
      ))}
    </>
  );
}

function BlocoDePublicacao({
  valores,
  campo,
}: {
  valores: EstadoDoFormulario;
  campo: <C extends keyof EstadoDoFormulario>(chave: C, valor: EstadoDoFormulario[C]) => void;
}) {
  return (
    <>
      <div className="grid gap-2">
        <Label>Categoria</Label>
        <Select value={valores.category} onValueChange={(valor) => campo('category', valor)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione uma categoria" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIAS_DO_BLOG.map((categoria) => (
              <SelectItem key={categoria} value={categoria}>
                {categoria}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <Label htmlFor="blog-published">Publicado</Label>
          <p className="text-xs text-muted-foreground">
            Desligado, o post fica como rascunho e só aparece aqui.
          </p>
        </div>
        <Switch
          id="blog-published"
          checked={valores.isPublished}
          onCheckedChange={(valor) => campo('isPublished', valor)}
        />
      </div>
    </>
  );
}

export function BlogPostFormDialog({
  open,
  post,
  isSaving,
  onOpenChange,
  onSubmit,
}: BlogPostFormDialogProps) {
  const formulario = useFormularioDePost(post, open);

  const salvar = async () => {
    if (!formulario.valido) return;
    await onSubmit(formulario.payload());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{post ? 'Editar post' : 'Novo post'}</DialogTitle>
          <DialogDescription>
            Publicado, o post fica visível para qualquer visitante do portal.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <CamposDeTexto
            valores={formulario.valores}
            mudarTitulo={formulario.mudarTitulo}
            campo={formulario.campo}
          />
          <BlocoDePublicacao valores={formulario.valores} campo={formulario.campo} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!formulario.valido || isSaving}>
            {isSaving ? 'Salvando…' : 'Salvar post'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
