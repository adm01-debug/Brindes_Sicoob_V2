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
import type { Tables, Json } from '@/integrations/supabase/types';

type Secao = Tables<'cms_sections'>;

export interface SaveCmsSectionInput {
  id?: string;
  name: string;
  type: string;
  content: Json;
  sort_order: number;
  is_active: boolean;
}

interface EstadoDoFormulario {
  name: string;
  type: string;
  title: string;
  subtitle: string;
  body: string;
  image_url: string;
  link_url: string;
  link_text: string;
  sort_order: string;
}

const FORMULARIO_VAZIO: EstadoDoFormulario = {
  name: '',
  type: 'texto',
  title: '',
  subtitle: '',
  body: '',
  image_url: '',
  link_url: '',
  link_text: '',
  sort_order: '0',
};

const TIPOS = ['texto', 'html'] as const;

function valoresDaSecao(secao: Secao | null): EstadoDoFormulario {
  if (!secao) return FORMULARIO_VAZIO;
  const conteudo = (secao.content ?? {}) as Record<string, unknown>;
  const ler = (chave: string) => (typeof conteudo[chave] === 'string' ? (conteudo[chave] as string) : '');
  return {
    name: secao.name,
    type: secao.type,
    title: ler('title'),
    subtitle: ler('subtitle'),
    body: ler('body'),
    image_url: ler('image_url'),
    link_url: ler('link_url'),
    link_text: ler('link_text'),
    sort_order: String(secao.sort_order ?? 0),
  };
}

function textoOuNulo(valor: string): string | null {
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

interface CampoProps {
  id: string;
  label: string;
  placeholder: string;
  valor: string;
  onChange: (valor: string) => void;
  multilinha?: boolean;
  tipo?: string;
}

function Campo({ id, label, placeholder, valor, onChange, multilinha, tipo }: CampoProps) {
  const Componente = multilinha ? Textarea : Input;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Componente
        id={id}
        type={multilinha ? undefined : tipo}
        placeholder={placeholder}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function campoTipo(
  tipo: string,
  onSelect: (valor: string) => void,
) {
  return (
    <div className="grid gap-2">
      <Label htmlFor="cms-section-type">Tipo</Label>
      <select
        id="cms-section-type"
        className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        value={tipo}
        onChange={(event) => onSelect(event.target.value)}
      >
        {TIPOS.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao === 'html' ? 'HTML livre' : 'Texto e imagem'}
          </option>
        ))}
      </select>
    </div>
  );
}

function useFormularioDeSecao(secao: Secao | null, open: boolean) {
  const [valores, setValores] = useState<EstadoDoFormulario>(FORMULARIO_VAZIO);
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    if (!open) return;
    setValores(valoresDaSecao(secao));
    setAtivo(secao?.is_active ?? true);
  }, [secao, open]);

  const campo = (chave: keyof EstadoDoFormulario, valor: string) =>
    setValores((atual) => ({ ...atual, [chave]: valor }));

  const payload = (): SaveCmsSectionInput => {
    const ehHtml = valores.type === 'html';
    const content: Record<string, string> = ehHtml
      ? { html: valores.body.trim() }
      : {
          title: textoOuNulo(valores.title) ?? '',
          subtitle: textoOuNulo(valores.subtitle) ?? '',
          body: valores.body.trim(),
          image_url: textoOuNulo(valores.image_url) ?? '',
          link_url: textoOuNulo(valores.link_url) ?? '',
          link_text: textoOuNulo(valores.link_text) ?? '',
        };
    Object.keys(content).forEach((chave) => {
      if (content[chave] === '') delete content[chave];
    });

    return {
      ...(secao ? { id: secao.id } : {}),
      name: valores.name.trim(),
      type: valores.type,
      content,
      sort_order: Number.parseInt(valores.sort_order, 10) || 0,
      is_active: ativo,
    };
  };

  return { valores, ativo, setAtivo, campo, payload };
}

type Formulario = ReturnType<typeof useFormularioDeSecao>;

function CorpoDoFormulario({ formulario }: { formulario: Formulario }) {
  const ehHtml = formulario.valores.type === 'html';
  return (
    <div className="grid gap-4 py-2">
      <Campo
        id="cms-section-name"
        label="Nome interno"
        placeholder="Aviso de prazo de entrega"
        valor={formulario.valores.name}
        onChange={(valor) => formulario.campo('name', valor)}
      />
      {campoTipo(formulario.valores.type, (valor) => formulario.campo('type', valor))}

      {ehHtml ? (
        <Campo
          id="cms-section-html"
          label="Conteúdo HTML"
          placeholder="<p>Texto da seção</p>"
          valor={formulario.valores.body}
          onChange={(valor) => formulario.campo('body', valor)}
          multilinha
        />
      ) : (
        <>
          <Campo
            id="cms-section-title"
            label="Título exibido"
            placeholder="Frete grátis acima de 20 peças"
            valor={formulario.valores.title}
            onChange={(valor) => formulario.campo('title', valor)}
          />
          <Campo
            id="cms-section-subtitle"
            label="Subtítulo"
            placeholder="Válido para todas as cooperativas"
            valor={formulario.valores.subtitle}
            onChange={(valor) => formulario.campo('subtitle', valor)}
          />
          <Campo
            id="cms-section-body"
            label="Texto"
            placeholder="Descrição da seção"
            valor={formulario.valores.body}
            onChange={(valor) => formulario.campo('body', valor)}
            multilinha
          />
          <Campo
            id="cms-section-image"
            label="Imagem (URL)"
            placeholder="https://…/imagem.jpg"
            valor={formulario.valores.image_url}
            onChange={(valor) => formulario.campo('image_url', valor)}
          />
          <Campo
            id="cms-section-link"
            label="Link (opcional)"
            placeholder="/catalogo"
            valor={formulario.valores.link_url}
            onChange={(valor) => formulario.campo('link_url', valor)}
          />
          <Campo
            id="cms-section-link-text"
            label="Texto do link"
            placeholder="Saiba mais"
            valor={formulario.valores.link_text}
            onChange={(valor) => formulario.campo('link_text', valor)}
          />
        </>
      )}

      <Campo
        id="cms-section-order"
        label="Ordem na página inicial"
        placeholder="0"
        valor={formulario.valores.sort_order}
        onChange={(valor) => formulario.campo('sort_order', valor)}
        tipo="number"
      />

      <div className="flex items-center justify-between rounded-lg border p-3">
        <Label htmlFor="cms-section-active">Mostrar no site</Label>
        <Switch id="cms-section-active" checked={formulario.ativo} onCheckedChange={formulario.setAtivo} />
      </div>
    </div>
  );
}

interface CmsSectionFormDialogProps {
  open: boolean;
  secao: Secao | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: SaveCmsSectionInput) => Promise<void>;
}

export function CmsSectionFormDialog({
  open,
  secao,
  isSaving,
  onOpenChange,
  onSubmit,
}: CmsSectionFormDialogProps) {
  const formulario = useFormularioDeSecao(secao, open);
  const nomePreenchido = formulario.valores.name.trim().length > 0;
  const corpoPreenchido = formulario.valores.type === 'html'
    ? formulario.valores.body.trim().length > 0
    : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{secao ? 'Editar seção' : 'Nova seção'}</DialogTitle>
          <DialogDescription>
            Seções ativas aparecem na página inicial, na ordem definida abaixo.
          </DialogDescription>
        </DialogHeader>

        <CorpoDoFormulario formulario={formulario} />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={isSaving || !nomePreenchido || !corpoPreenchido}
            onClick={() => void onSubmit(formulario.payload())}
          >
            {isSaving ? 'Salvando…' : 'Salvar seção'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}