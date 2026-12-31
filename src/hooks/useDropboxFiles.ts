/**
 * useDropboxFiles — Hook for browsing Dropbox files via dropbox-list edge function
 */

import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { interpretarErroDeFuncao } from "@/lib/edge-function-error";

export interface DropboxEntry {
  ".tag": "file" | "folder";
  name: string;
  path_lower: string;
  path_display: string;
  id: string;
  size?: number;
  client_modified?: string;
  server_modified?: string;
  thumbnail_url?: string;
}

interface RespostaListagem {
  entries?: DropboxEntry[];
  path?: string;
  root?: string;
  cursor?: string;
  has_more?: boolean;
}

/** O servidor prende a navegação à pasta liberada e devolve onde ela parou. */
function lerListagem(data: RespostaListagem | null, pedido: string) {
  return {
    entries: data?.entries ?? [],
    path: data?.path ?? pedido,
    root: data?.root ?? "",
    cursor: data?.has_more ? data.cursor ?? null : null,
  };
}

async function avisarErro(err: unknown, padrao: string) {
  const { mensagem } = await interpretarErroDeFuncao(err, padrao);
  toast.error("Erro Dropbox", { description: mensagem });
}

export function useDropboxFiles() {
  const [entries, setEntries] = useState<DropboxEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [isRestricted, setIsRestricted] = useState(false);
  const [currentPath, setCurrentPath] = useState("");
  const [rootPath, setRootPath] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const listagemAtual = useRef(0);

  const checkConnection = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke("dropbox-list", {
        body: { action: "check" },
      });
      if (error) throw error;
      setIsConnected(data?.connected || false);
      return data?.connected || false;
    } catch (err) {
      const { status } = await interpretarErroDeFuncao(err, "");
      setIsRestricted(status === 401 || status === 403);
      setIsConnected(false);
      return false;
    }
  }, []);

  const listFiles = useCallback(async (path: string = "") => {
    listagemAtual.current += 1;
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("dropbox-list", {
        body: { path, action: "list" },
      });
      if (error) throw error;
      const listagem = lerListagem(data, path);
      setEntries(listagem.entries);
      setCurrentPath(listagem.path);
      setRootPath(listagem.root);
      setNextCursor(listagem.cursor);
      return listagem.entries;
    } catch (err) {
      await avisarErro(err, "Erro ao listar arquivos");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor) return;
    const listagemPedida = listagemAtual.current;
    setIsLoadingMore(true);
    try {
      const { data, error } = await supabase.functions.invoke("dropbox-list", {
        body: { path: currentPath, action: "list", cursor: nextCursor },
      });
      if (error) throw error;
      // Trocou de pasta enquanto carregava: estes itens não são da pasta aberta.
      if (listagemPedida !== listagemAtual.current) return;
      const listagem = lerListagem(data, currentPath);
      setEntries((atuais) => [...atuais, ...listagem.entries]);
      setNextCursor(listagem.cursor);
    } catch (err) {
      await avisarErro(err, "Erro ao carregar mais arquivos");
    } finally {
      setIsLoadingMore(false);
    }
  }, [currentPath, nextCursor]);

  const openFile = useCallback(async (entry: DropboxEntry) => {
    // A aba abre no clique: depois da resposta, o navegador a bloquearia.
    const aba = window.open("", "_blank");
    if (!aba) {
      toast.error("O navegador bloqueou a nova aba", { description: "Libere pop-ups para este site e tente de novo." });
      return;
    }
    aba.opener = null;
    setOpeningId(entry.id);
    try {
      const { data, error } = await supabase.functions.invoke("dropbox-list", {
        body: { path: entry.path_lower, action: "link" },
      });
      if (error) throw error;
      if (!data?.link) throw new Error("Resposta sem link");
      aba.location.href = data.link;
    } catch (err) {
      aba.close();
      await avisarErro(err, "Não foi possível abrir o arquivo");
    } finally {
      setOpeningId(null);
    }
  }, []);

  const navigateToFolder = useCallback(async (folderPath: string) => {
    return listFiles(folderPath);
  }, [listFiles]);

  const navigateUp = useCallback(async () => {
    if (!currentPath) return;
    const parentPath = currentPath.split("/").slice(0, -1).join("/");
    return listFiles(parentPath);
  }, [currentPath, listFiles]);

  return {
    entries,
    isLoading,
    isConnected,
    isRestricted,
    currentPath,
    rootPath,
    hasMore: nextCursor !== null,
    isLoadingMore,
    openingId,
    checkConnection,
    listFiles,
    loadMore,
    openFile,
    navigateToFolder,
    navigateUp,
  };
}
