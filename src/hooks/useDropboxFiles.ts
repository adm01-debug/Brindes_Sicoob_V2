/**
 * useDropboxFiles — Hook for browsing Dropbox files via dropbox-list edge function
 */

import { useState, useCallback } from "react";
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

/** O servidor prende a navegação à pasta liberada e devolve onde ela parou. */
function lerListagem(
  data: { entries?: DropboxEntry[]; path?: string; root?: string } | null,
  pedido: string,
) {
  return { entries: data?.entries ?? [], path: data?.path ?? pedido, root: data?.root ?? "" };
}

export function useDropboxFiles() {
  const [entries, setEntries] = useState<DropboxEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [isRestricted, setIsRestricted] = useState(false);
  const [currentPath, setCurrentPath] = useState("");
  const [rootPath, setRootPath] = useState("");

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
      return listagem.entries;
    } catch (err) {
      const { mensagem } = await interpretarErroDeFuncao(err, "Erro ao listar arquivos");
      toast.error("Erro Dropbox", { description: mensagem });
      return [];
    } finally {
      setIsLoading(false);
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
    checkConnection,
    listFiles,
    navigateToFolder,
    navigateUp,
  };
}
