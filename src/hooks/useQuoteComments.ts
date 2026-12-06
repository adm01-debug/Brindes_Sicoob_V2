import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface QuoteComment {
  id: string;
  quote_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  // Joined
  author_name: string | null;
  author_avatar: string | null;
  replies?: QuoteComment[];
}

export function useQuoteComments(quoteId: string | undefined) {
  const { user } = useAuth();
  const [comments, setComments] = useState<QuoteComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!quoteId) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("quote_comments")
        .select("*")
        .eq("quote_id", quoteId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Fetch author profiles
      const userIds = [...new Set((data || []).map((c) => c.user_id))];
      let profileMap: Record<string, { full_name: string | null; avatar_url: string | null }> = {};

      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", userIds);

        if (profiles) {
          profileMap = Object.fromEntries(
            profiles.map((p) => [p.user_id, { full_name: p.full_name, avatar_url: p.avatar_url }])
          );
        }
      }

      const enriched: QuoteComment[] = (data || []).map((c) => ({
        ...c,
        author_name: profileMap[c.user_id]?.full_name || "Usuário",
        author_avatar: profileMap[c.user_id]?.avatar_url || null,
      }));

      // Build thread tree
      const topLevel = enriched.filter((c) => !c.parent_id);
      const childMap = new Map<string, QuoteComment[]>();
      enriched
        .filter((c) => c.parent_id)
        .forEach((c) => {
          const parentId = c.parent_id;
          if (!parentId) return;
          const arr = childMap.get(parentId) || [];
          arr.push(c);
          childMap.set(parentId, arr);
        });

      topLevel.forEach((c) => {
        c.replies = childMap.get(c.id) || [];
      });

      setComments(topLevel);
    } catch (err) {
      console.error("Error fetching comments:", err);
    } finally {
      setIsLoading(false);
    }
  }, [quoteId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const addComment = async (content: string, parentId?: string) => {
    if (!quoteId || !user) return;
    try {
      const { error } = await supabase.from("quote_comments").insert({
        quote_id: quoteId,
        user_id: user.id,
        parent_id: parentId || null,
        content,
      });

      if (error) throw error;

      // Create notification for other participants
      await createCommentNotification(quoteId, user.id, content, parentId);

      toast.success("Comentário adicionado");
      await fetchComments();
    } catch (err) {
      console.error("Error adding comment:", err);
      toast.error("Erro ao adicionar comentário");
    }
  };

  const updateComment = async (commentId: string, content: string) => {
    try {
      const { error } = await supabase
        .from("quote_comments")
        .update({ content, is_edited: true, updated_at: new Date().toISOString() })
        .eq("id", commentId);

      if (error) throw error;
      toast.success("Comentário atualizado");
      await fetchComments();
    } catch (err) {
      console.error("Error updating comment:", err);
      toast.error("Erro ao atualizar comentário");
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      const { error } = await supabase
        .from("quote_comments")
        .delete()
        .eq("id", commentId);

      if (error) throw error;
      toast.success("Comentário removido");
      await fetchComments();
    } catch (err) {
      console.error("Error deleting comment:", err);
      toast.error("Erro ao remover comentário");
    }
  };

  return { comments, isLoading, addComment, updateComment, deleteComment, refetch: fetchComments };
}

/**
 * SIC-115: citar alguem com `@nome` nao gerava nada — o usuario achava que
 * tinha avisado a pessoa. Extrai os nomes citados e resolve para user_id em
 * `profiles.full_name`, aceitando o nome completo ou uma palavra dele.
 */
async function resolveMentionedUserIds(content: string, authorId: string): Promise<string[]> {
  const citados = [...content.matchAll(/@([\p{L}][\p{L}\d._-]*(?:\s+[\p{L}][\p{L}\d._-]*)?)/gu)]
    .map((m) => (m[1] ?? "").trim().toLowerCase())
    .filter((nome) => nome.length >= 2);
  if (citados.length === 0) return [];

  const { data } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .not("full_name", "is", null)
    .limit(500);

  const encontrados = (data ?? [])
    .filter((p) => {
      const nome = (p.full_name ?? "").toLowerCase().trim();
      if (!nome) return false;
      return citados.some((c) => nome === c || nome.startsWith(c + " ") || nome.split(/\s+/).includes(c));
    })
    .map((p) => p.user_id as string)
    .filter((uid) => uid !== authorId);

  return [...new Set(encontrados)];
}

async function createCommentNotification(quoteId: string, authorId: string, content: string, parentId?: string) {
  try {
    // Get all participants in this quote's comments (except the author)
    const { data: participants } = await supabase
      .from("quote_comments")
      .select("user_id")
      .eq("quote_id", quoteId);

    const uniqueUsers = [...new Set((participants || []).map((p) => p.user_id))].filter(
      (uid) => uid !== authorId
    );
    // SIC-115: quem foi citado com @nome recebe mesmo sem ter comentado antes.
    const mencionados = (await resolveMentionedUserIds(content, authorId)).filter(
      (uid) => !uniqueUsers.includes(uid)
    );

    if (uniqueUsers.length === 0 && mencionados.length === 0) return;

    const preview = content.length > 60 ? content.slice(0, 60) + "?" : content;
    const notifications = [
      ...uniqueUsers.map((uid) => ({
        user_id: uid,
        title: parentId ? "Nova resposta em or?amento" : "Novo coment?rio em or?amento",
        message: preview,
        type: "quote_comment",
        category: "quotes",
        metadata: { quote_id: quoteId },
      })),
      ...mencionados.map((uid) => ({
        user_id: uid,
        title: "Voc? foi mencionado em um or?amento",
        message: preview,
        type: "quote_mention",
        category: "quotes",
        metadata: { quote_id: quoteId },
      })),
    ];

    await supabase.from("workspace_notifications").insert(notifications);
  } catch {
    // Non-blocking
  }
}
