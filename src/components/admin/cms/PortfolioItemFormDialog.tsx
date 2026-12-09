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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { PortfolioItem, SavePortfolioItemInput } from '@/hooks/usePortfolioItems';

interface PortfolioItemFormDialogProps {
  open: boolean;
  item: PortfolioItem | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: SavePortfolioItemInput) => Promise<void>;
}

interface EstadoDoFormulario {
  title: string;
  description: string;
  image_url: string;
  client_name: string;
  category: string;
  link_url: string;
  sort_order: string;
}

const FORMULARIO_VAZIO: EstadoDoFormulario = {
  title: '',
  description: '',
  image_url: '',
  client_name: '',
  category: '',
  link_url: '',
  sort_order: '0',
};

function valoresDoCase(item: PortfolioItem | null): EstadoDoFormulario {
  if (!item) return FORMULARIO_VAZIO;
  return {
    title: item.title,
    description: item.description ?? '',
    image_url: item.image_url ?? '',
    client_name: item.client_name ?? '',
    category: item.category ?? '',
    link_url: item.link_url ?? '',
    sort_order: String(item.sort_order ?? 0),
  };
}

function textoOuNulo(valor: string): string | null {
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

interface DefinicaoDeCampo {
  chave: keyof EstadoDoFormulario;
  id: string;
  label: string;
  placeholder: string;
  multilinha?: boolean;
  tipo?: string;
}

const CAMPOS: readonly DefinicaoDeCampo[] = [
  { chave: 'title', id: 'case-title', label: 'Título', placeholder: 'Kit de boas-vindas Sicoob' },
  {
    chave: 'description',
    id: 'case-description',
    label: 'Descrição',
    placeholder: 'O que foi entregue neste case',
    multilinha: true,
  },
  {
    chave: 'image_url',
    id: 'case-image',
    label: 'Imagem (URL)',
    placeholder: 'https://…/foto-do-case.jpg',
  },
  {
    chave: 'client_name',
    id: 'case-client',
    label: 'Cliente',
    placeholder: 'Sicoob Credicomin',
  },
  {
    chave: 'category',
    id: 'case-category',
    label: 'Categoria',
    placeholder: 'Kits, Eventos, Vestuário',
  },
  { chave: 'link_url', id: 'case-link', label: 'Link (opcional)', placeholder: 'https://…' },
  {
    chave: 'sort_order',
    id: 'case-order',
    label: 'Ordem na vitrine',
    placeholder: '0',
    tipo: 'number',
  },
];

function CampoDoCase({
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
        type={definicao.multilinha ? undefined : definicao.tipo}
        placeholder={definicao.placeholder}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function useFormularioDeCase(item: PortfolioItem | null, open: boolean) {
  const [valores, setValores] = useState<EstadoDoFormulario>(FORMULARIO_VAZIO);
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    if (!open) return;
    setValores(valoresDoCase(item));
    setAtivo(item?.is_active ?? true);
  }, [item, open]);

  const campo = (chave: keyof EstadoDoFormulario, valor: string) =>
    setValores((atual) => ({ ...atual, [chave]: valor }));

  const payload = (): SavePortfolioItemInput => ({
    ...(item ? { id: item.id } : {}),
    title: valores.title.trim(),
    description: textoOuNulo(valores.description),
    image_url: textoOuNulo(valores.image_url),
    client_name: textoOuNulo(valores.client_name),
    category: textoOuNulo(valores.category),
    link_url: textoOuNulo(valores.link_url),
    sort_order: Number.parseInt(valores.sort_order, 10) || 0,
    is_active: ativo,
  });

  return { valores, ativo, setAtivo, campo, payload };
}

type Formulario = ReturnType<typeof useFormularioDeCase>;

function CorpoDoFormulario({ formulario }: { formulario: Formulario }) {
  return (
    <div className="grid gap-4 py-2">
      {CAMPOS.map((definicao) => (
        <CampoDoCase
          key={definicao.id}
          definicao={definicao}
          valor={formulario.valores[definicao.chave]}
          onChange={(valor) => formulario.campo(definicao.chave, valor)}
        />
      ))}

      <div className="flex items-center justify-between rounded-lg border p-3">
        <Label htmlFor="case-active">Mostrar na vitrine</Label>
        <Switch id="case-active" checked={formulario.ativo} onCheckedChange={formulario.setAtivo} />
      </div>
    </div>
  );
}

export function PortfolioItemFormDialog({
  open,
  item,
  isSaving,
  onOpenChange,
  onSubmit,
}: PortfolioItemFormDialogProps) {
  const formulario = useFormularioDeCase(item, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? 'Editar case' : 'Novo case'}</DialogTitle>
          <DialogDescription>
            Cases ativos aparecem na vitrine da página inicial, na ordem definida abaixo.
          </DialogDescription>
        </DialogHeader>

        <CorpoDoFormulario formulario={formulario} />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={isSaving || formulario.valores.title.trim().length === 0}
            onClick={() => void onSubmit(formulario.payload())}
          >
            {isSaving ? 'Salvando…' : 'Salvar case'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
