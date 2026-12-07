import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

export const MAGIC_UP_FEEDBACK_KEY = 'magic-up-feedback';

export interface MagicUpComment {
  id: string;
  authorName: string;
  comment: string;
  createdAt: string;
  /** Visível para quem receber o link público da imagem. */
  isPublic: boolean;
}

export interface MagicUpReaction {
  id: string;
  reactionType: string;
}

export interface MagicUpFeedback {
  comments: MagicUpComment[];
  reactions: MagicUpReaction[];
}

export interface AddCommentInput {
  authorName: string;
  comment: string;
}

export interface ToggleReactionInput {
  reactionType: string;
  existingId: string | null;
}

export function mensagemDeFalhaNoFeedback(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Só quem gerou esta imagem pode registrar comentário ou reação nela.';
  }
  if (codigo === '23503') {
    return 'Esta geração não existe mais no histórico.';
  }
  return error instanceof Error ? error.message : 'Não foi possível salvar o comentário.';
}

async function buscarFeedback(generationId: string): Promise<MagicUpFeedback> {
  const [comentarios, reacoes] = await Promise.all([
    supabase
      .from('magic_up_comments')
      .select('id, author_name, comment, created_at, is_public')
      .eq('generation_id', generationId)
      .order('created_at', { ascending: false }),
    supabase
      .from('magic_up_reactions')
      .select('id, reaction_type')
      .eq('generation_id', generationId),
  ]);
  if (comentarios.error) throw comentarios.error;
  if (reacoes.error) throw reacoes.error;
  return {
    comments: (comentarios.data ?? []).map((linha) => ({
      id: linha.id,
      authorName: linha.author_name,
      comment: linha.comment,
      createdAt: linha.created_at,
      isPublic: linha.is_public === true,
    })),
    reactions: (reacoes.data ?? []).map((linha) => ({
      id: linha.id,
      reactionType: linha.reaction_type,
    })),
  };
}

async function inserirComentario(
  generationId: string,
  userId: string,
  input: AddCommentInput,
): Promise<void> {
  const { error } = await supabase.from('magic_up_comments').insert({
    generation_id: generationId,
    user_id: userId,
    author_name: input.authorName,
    comment: input.comment,
    // Nasce como nota interna; o painel permite publicar no link depois.
    is_public: false,
  });
  if (error) throw error;
}

/**
 * O comentário nasce como nota interna (is_public = false); só aparece em
 * /magic-up-publico/:token depois que o dono marca como público.
 */
async function alterarVisibilidadeDoComentario(commentId: string, isPublic: boolean): Promise<void> {
  const { error } = await supabase
    .from('magic_up_comments')
    .update({ is_public: isPublic })
    .eq('id', commentId);
  if (error) throw error;
}

async function removerComentario(commentId: string): Promise<void> {
  const { error } = await supabase.from('magic_up_comments').delete().eq('id', commentId);
  if (error) throw error;
}

/**
 * O índice único é (generation_id, reaction_type, ip_hash) e `ip_hash` fica
 * nulo no navegador — em Postgres nulos não colidem, então a reação é alternada
 * pelo id que já está em tela, nunca por upsert.
 */
async function alternarReacao(
  generationId: string,
  userId: string,
  input: ToggleReactionInput,
): Promise<void> {
  if (input.existingId) {
    const { error } = await supabase.from('magic_up_reactions').delete().eq('id', input.existingId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('magic_up_reactions').insert({
    generation_id: generationId,
    user_id: userId,
    reaction_type: input.reactionType,
  });
  if (error) throw error;
}

type VisibilidadeDoComentario = { id: string; isPublic: boolean };

function mensagemDeVisibilidade(isPublic: boolean): string {
  return isPublic ? 'Comentário publicado no link' : 'Comentário ocultado do link';
}

function useEscritasDeComentario(
  generationId: string | null,
  userId: string | undefined,
  invalidar: () => void,
  avisarErro: (error: unknown) => void,
) {
  const addComment = useMutation({
    mutationFn: (input: AddCommentInput) =>
      inserirComentario(generationId as string, userId as string, input),
    onSuccess: () => {
      toast.success('Comentário registrado');
      invalidar();
    },
    onError: avisarErro,
  });

  const deleteComment = useMutation({
    mutationFn: removerComentario,
    onSuccess: invalidar,
    onError: avisarErro,
  });

  const setCommentVisibility = useMutation({
    mutationFn: (input: VisibilidadeDoComentario) =>
      alterarVisibilidadeDoComentario(input.id, input.isPublic),
    onSuccess: (_, input) => {
      toast.success(mensagemDeVisibilidade(input.isPublic));
      invalidar();
    },
    onError: avisarErro,
  });

  return { addComment, deleteComment, setCommentVisibility };
}

export function useMagicUpFeedback(generationId: string | null) {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const invalidar = () =>
    queryClient.invalidateQueries({ queryKey: [MAGIC_UP_FEEDBACK_KEY, generationId] });
  const avisarErro = (error: unknown) => toast.error(mensagemDeFalhaNoFeedback(error));

  const query = useQuery({
    queryKey: [MAGIC_UP_FEEDBACK_KEY, generationId],
    queryFn: () => buscarFeedback(generationId as string),
    enabled: Boolean(generationId),
  });

  const { addComment, deleteComment, setCommentVisibility } = useEscritasDeComentario(
    generationId,
    userId,
    invalidar,
    avisarErro,
  );

  const toggleReaction = useMutation({
    mutationFn: (input: ToggleReactionInput) =>
      alternarReacao(generationId as string, userId as string, input),
    onSuccess: invalidar,
    onError: avisarErro,
  });

  return {
    feedback: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    addComment,
    deleteComment,
    setCommentVisibility,
    toggleReaction,
  };
}
