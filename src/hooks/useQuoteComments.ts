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
