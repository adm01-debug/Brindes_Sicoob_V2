import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Heart, MessageSquare, ThumbsUp, Trash2, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  useMagicUpFeedback,
  type MagicUpComment,
  type MagicUpFeedback,
} from '@/hooks/useMagicUpFeedback';
import { cn } from '@/lib/utils';

interface MagicUpFeedbackPanelProps {
  generationId: string | null;
  authorPadrao?: string | null;
}

export const REACOES_DISPONIVEIS = [
  { tipo: 'aprovado', rotulo: 'Aprovado', icone: ThumbsUp },
  { tipo: 'amei', rotulo: 'Amei', icone: Heart },
  { tipo: 'ajustar', rotulo: 'Pedir ajuste', icone: Wrench },
] as const;

const SEM_GERACAO = 'Gere uma imagem para registrar o retorno do cliente.';
const SEM_COMENTARIO = 'Nenhum comentário registrado nesta imagem.';

function dataDoComentario(valor: string): string {
  return new Date(valor).toLocaleString('pt-BR');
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
      className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
    >
      <p className="flex items-center gap-1 font-medium">
        <AlertCircle className="h-4 w-4" /> Não foi possível carregar o retorno: {mensagem}
      </p>
      <p className="mt-1 text-xs">
        Isto não é uma lista vazia: a consulta ao banco falhou e nada foi lido.
      </p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

function BotoesDeReacao({
  feedback,
  pendente,
  onAlternar,
}: {
  feedback: MagicUpFeedback | undefined;
  pendente: boolean;
  onAlternar: (reactionType: string, existingId: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {REACOES_DISPONIVEIS.map((reacao) => {
        const marcada = (feedback?.reactions ?? []).find(
          (item) => item.reactionType === reacao.tipo,
        );
        return (
          <Button
            key={reacao.tipo}
            type="button"
            size="sm"
            variant={marcada ? 'default' : 'outline'}
            disabled={pendente}
            aria-pressed={Boolean(marcada)}
            className="gap-1"
            onClick={() => onAlternar(reacao.tipo, marcada?.id ?? null)}
          >
            <reacao.icone className={cn('h-4 w-4', marcada && 'fill-current')} />
            {reacao.rotulo}
          </Button>
        );
      })}
    </div>
  );
}

function LinhaDeComentario({
  comentario,
  onExcluir,
  onAlternarVisibilidade,
}: {
  comentario: MagicUpComment;
  onExcluir: (id: string) => void;
  onAlternarVisibilidade: (id: string, isPublic: boolean) => void;
}) {
  return (
    <li className="rounded-lg border border-border/60 p-2 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">
            {comentario.authorName}{' '}
            <span className="text-xs font-normal text-muted-foreground">
              · {dataDoComentario(comentario.createdAt)}
            </span>
          </p>
          <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{comentario.comment}</p>
          {comentario.isPublic && (
            <Badge variant="outline" className="mt-1 h-5 px-1.5 text-[10px]">
              No link público
            </Badge>
          )}
        </div>
        <AcoesDoComentario
          comentario={comentario}
          onExcluir={onExcluir}
          onAlternarVisibilidade={onAlternarVisibilidade}
        />
      </div>
    </li>
  );
}

function AcoesDoComentario({
  comentario,
  onExcluir,
  onAlternarVisibilidade,
}: {
  comentario: MagicUpComment;
  onExcluir: (id: string) => void;
  onAlternarVisibilidade: (id: string, isPublic: boolean) => void;
}) {
  const rotulo = comentario.isPublic
    ? `Ocultar comentário de ${comentario.authorName} do link público`
    : `Publicar comentário de ${comentario.authorName} no link público`;
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        aria-label={rotulo}
        onClick={() => onAlternarVisibilidade(comentario.id, !comentario.isPublic)}
      >
        {comentario.isPublic ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-destructive hover:bg-destructive/10"
        aria-label={`Excluir comentário de ${comentario.authorName}`}
        onClick={() => onExcluir(comentario.id)}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function ListaDeComentarios({
  feedback,
  isLoading,
  onExcluir,
  onAlternarVisibilidade,
}: {
  feedback: MagicUpFeedback | undefined;
  isLoading: boolean;
  onExcluir: (id: string) => void;
  onAlternarVisibilidade: (id: string, isPublic: boolean) => void;
}) {
  if (isLoading) {
    return <div className="h-10 animate-pulse rounded-lg bg-muted" />;
  }
  const comentarios = feedback?.comments ?? [];
  if (comentarios.length === 0) {
    return <p className="text-sm text-muted-foreground">{SEM_COMENTARIO}</p>;
  }
  return (
    <ul className="space-y-2">
      {comentarios.map((comentario) => (
        <LinhaDeComentario
          key={comentario.id}
          comentario={comentario}
          onExcluir={onExcluir}
          onAlternarVisibilidade={onAlternarVisibilidade}
        />
      ))}
    </ul>
  );
}

function useFormularioDeComentario(authorPadrao: string | null | undefined) {
  const [autor, setAutor] = useState(authorPadrao?.trim() || 'Cliente');
  const [texto, setTexto] = useState('');
  const valido = texto.trim().length > 0 && autor.trim().length > 0;
  return {
    autor,
    setAutor,
    texto,
    setTexto,
    valido,
    limpar: () => setTexto(''),
    payload: () => ({ authorName: autor.trim(), comment: texto.trim() }),
  };
}

function FormularioDeComentario({
  formulario,
  pendente,
  onEnviar,
}: {
  formulario: ReturnType<typeof useFormularioDeComentario>;
  pendente: boolean;
  onEnviar: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid gap-1.5">
        <Label htmlFor="magic-up-comment-author">Quem comentou</Label>
        <Input
          id="magic-up-comment-author"
          value={formulario.autor}
          onChange={(event) => formulario.setAutor(event.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="magic-up-comment-text">Comentário</Label>
        <Textarea
          id="magic-up-comment-text"
          placeholder="Ex.: cliente pediu o logo maior no canto direito"
          value={formulario.texto}
          onChange={(event) => formulario.setTexto(event.target.value)}
        />
      </div>
      <Button type="button" disabled={!formulario.valido || pendente} onClick={onEnviar}>
        {pendente ? 'Registrando…' : 'Registrar comentário'}
      </Button>
    </div>
  );
}

type PainelDeRetorno = ReturnType<typeof useMagicUpFeedback>;

function CorpoDoRetorno({
  generationId,
  painel,
  formulario,
  onEnviar,
}: {
  generationId: string | null;
  painel: PainelDeRetorno;
  formulario: ReturnType<typeof useFormularioDeComentario>;
  onEnviar: () => void;
}) {
  if (!generationId) {
    return <p className="text-sm text-muted-foreground">{SEM_GERACAO}</p>;
  }
  if (painel.error) {
    return (
      <FalhaDeLeitura
        mensagem={painel.error instanceof Error ? painel.error.message : 'erro desconhecido'}
        onTentarDeNovo={() => void painel.refetch()}
      />
    );
  }
  return (
    <>
      <BotoesDeReacao
        feedback={painel.feedback}
        pendente={painel.toggleReaction.isPending}
        onAlternar={(reactionType, existingId) =>
          painel.toggleReaction.mutate({ reactionType, existingId })
        }
      />
      <ListaDeComentarios
        feedback={painel.feedback}
        isLoading={painel.isLoading}
        onExcluir={(id) => painel.deleteComment.mutate(id)}
        onAlternarVisibilidade={(id, isPublic) => painel.setCommentVisibility.mutate({ id, isPublic })}
      />
      <FormularioDeComentario
        formulario={formulario}
        pendente={painel.addComment.isPending}
        onEnviar={onEnviar}
      />
    </>
  );
}

export function MagicUpFeedbackPanel({ generationId, authorPadrao }: MagicUpFeedbackPanelProps) {
  const painel = useMagicUpFeedback(generationId);
  const formulario = useFormularioDeComentario(authorPadrao);
  const total = painel.feedback?.comments.length ?? 0;

  const enviar = async () => {
    try {
      await painel.addComment.mutateAsync(formulario.payload());
      formulario.limpar();
    } catch {
      // O hook já exibe a mensagem do servidor e o texto continua no formulário.
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4 text-primary" /> Retorno do cliente
          {total > 0 && (
            <Badge variant="secondary" className="text-xs">
              {total}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <CorpoDoRetorno
          generationId={generationId}
          painel={painel}
          formulario={formulario}
          onEnviar={enviar}
        />
      </CardContent>
    </Card>
  );
}
