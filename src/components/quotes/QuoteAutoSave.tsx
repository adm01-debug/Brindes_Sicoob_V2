/**
 * QuoteAutoSave - Sistema de auto-save para orçamentos
 * Salva rascunhos automaticamente no localStorage com indicador visual
 */

import { forwardRef, useState, useEffect, useRef, type MutableRefObject } from 'react';
import { Cloud, CloudOff, Check, Loader2, AlertCircle, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { descartarRascunho, useAutoSave } from '@/hooks/useAutoSave';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'offline' | 'conflict';

/**
 * Onde a edição está guardada. `local` é a cópia do navegador: sobrevive a
 * recarregar a aba e nada mais — não é o orçamento gravado.
 */
type LocalStatus = 'aguardando' | 'local' | 'erro' | 'conflito';

/** Trecho da mensagem do `useAutoSave` que identifica conflito entre abas. */
const CONFLICT_MESSAGE_FRAGMENT = 'alterado em outra aba';

interface QuoteAutoSaveProps {
  quoteId?: string;
  /** Identificador do usuário autenticado; impede restauração entre contas. */
  scopeId?: string | null;
  /** Desliga persistência e restauração em propostas imutáveis. */
  enabled?: boolean;
  /**
   * O formulário bate com o que o servidor confirmou. Sem isto, uma edição só
   * guardada no navegador apareceria como "Salvo", e o vendedor sairia achando
   * que o orçamento está no sistema.
   */
  onServerSaved?: boolean;
  data: unknown;
  onChange?: (hasUnsavedChanges: boolean) => void;
  onRestore?: (data: Record<string, unknown>) => void;
  className?: string;
}

export function createQuoteDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Lê o id do rascunho novo sem criar um (ao contrário de `getQuoteDraftIdForScope`). */
function lerRascunhoNovoDaSessao(scopeId: string): string | null {
  try {
    return sessionStorage.getItem(`quote-new-draft:${scopeId}`);
  } catch {
    return null;
  }
}

/**
 * Apaga o rascunho local deste orçamento.
 *
 * Usado quando o usuário confirma "sair sem salvar": sem isto, a edição que ele
 * descartou é restaurada por cima do que veio do servidor na próxima abertura.
 */
export function limparRascunhoDoOrcamento(args: {
  scopeId?: string | null;
  quoteId?: string | null;
  data: unknown;
}): void {
  const { scopeId, quoteId, data } = args;
  if (!scopeId) return;
  const chave = quoteId
    ? `quote:${scopeId}:${quoteId}`
    : (() => {
        const id = lerRascunhoNovoDaSessao(scopeId);
        return id ? `draft:${scopeId}:${id}` : null;
      })();
  if (!chave) return;
  // Só o rascunho que guarda exatamente este conteúdo: o mesmo orçamento aberto
  // em duas abas tem a mesma chave, e o descarte de uma não pode apagar o
  // trabalho mais novo da outra.
  descartarRascunho(chave, data);
}

export function getQuoteDraftIdForScope(scopeId: string): string {
  const sessionKey = `quote-new-draft:${scopeId}`;
  try {
    const current = sessionStorage.getItem(sessionKey);
    if (current) return current;
    const draftId = createQuoteDraftId();
    sessionStorage.setItem(sessionKey, draftId);
    return draftId;
  } catch {
    return createQuoteDraftId();
  }
}

function useScopedQuoteDraftId(enabled: boolean, scopeId?: string | null, quoteId?: string) {
  const [draft, setDraft] = useState<{ scopeId: string; id: string } | null>(null);
  useEffect(() => {
    if (!enabled || !scopeId || quoteId) {
      setDraft(null);
      return;
    }
    setDraft({ scopeId, id: getQuoteDraftIdForScope(scopeId) });
  }, [enabled, scopeId, quoteId]);
  return scopeId && draft?.scopeId === scopeId ? draft.id : null;
}

function statusIcon(status: SaveStatus, localStatus: LocalStatus) {
  if (status === 'saving') return <Loader2 className="h-4 w-4 animate-spin" />;
  if (status === 'saved')
    return localStatus === 'local' ? (
      <Save className="h-4 w-4 text-warning" />
    ) : (
      <Check className="h-4 w-4 text-success" />
    );
  if (status === 'error') return <AlertCircle className="h-4 w-4 text-destructive" />;
  if (status === 'offline') return <CloudOff className="h-4 w-4 text-warning" />;
  return <Cloud className="h-4 w-4" />;
}

/**
 * A cópia local não é o orçamento: dizer "salvo" sem dizer onde é o defeito que
 * levava o vendedor a fechar a aba achando que o pedido estava no sistema.
 */
type TextoArgs = {
  status: SaveStatus;
  localStatus: LocalStatus;
  hasChanges: boolean;
  onServerSaved: boolean;
  lastSaved: Date | null;
};

function textoEmRepouso(lastSaved: Date | null): string {
  return lastSaved
    ? `No servidor · cópia local às ${format(lastSaved, 'HH:mm', { locale: ptBR })}`
    : 'No servidor';
}

/** Motivo do estado fora de repouso; `null` quando a cópia local está em dia. */
function textoDeEstado({ status, localStatus }: TextoArgs): string | null {
  if (status === 'conflict') return 'Conflito em outra aba';
  if (status === 'error') return 'Erro ao salvar neste dispositivo';
  if (status === 'offline') return 'Offline — sem salvar neste dispositivo';
  if (status === 'saving') return 'Salvando neste dispositivo...';
  if (status === 'saved')
    return localStatus === 'local' ? 'Salvo neste dispositivo' : 'Alterações no servidor';
  return null;
}

function statusText(args: TextoArgs): string {
  const { hasChanges, onServerSaved, lastSaved } = args;
  if (args.status === 'idle' && !hasChanges) return textoEmRepouso(lastSaved);
  const base = textoDeEstado(args) ?? 'Alterações não salvas';
  // Conflito já diz que a edição não foi guardada em lugar nenhum.
  if (args.status === 'conflict') return base;
  return !onServerSaved && hasChanges ? `${base} — não está no servidor` : base;
}

function AutoSaveDetails({
  label,
  error,
  lastSaved,
  onServerSaved,
}: {
  label: string;
  error: Error | null;
  lastSaved: Date | null;
  onServerSaved: boolean;
}) {
  return (
    <TooltipContent>
      <div className="space-y-1 text-xs">
        <p className="font-medium">{label}</p>
        {error && <p className="text-muted-foreground">{error.message}</p>}
        {lastSaved && (
          <p className="text-muted-foreground">
            Cópia local: {format(lastSaved, 'HH:mm:ss', { locale: ptBR })}
          </p>
        )}
        <p className="text-muted-foreground">
          {onServerSaved
            ? 'Esta tela bate com o que foi gravado no servidor.'
            : 'A cópia local não substitui o botão de salvar.'}
        </p>
      </div>
    </TooltipContent>
  );
}

// forwardRef obrigatório: este componente é usado como filho de
// `TooltipTrigger asChild`, cujo Slot repassa o ref para posicionar o tooltip.
const AutoSaveTrigger = forwardRef<
  HTMLDivElement,
  {
    status: SaveStatus;
    label: string;
    localStatus: LocalStatus;
    naoCopiado: boolean;
    className?: string;
  }
>(function AutoSaveTrigger({ status, label, localStatus, naoCopiado, className }, ref) {
  return (
    <div ref={ref} className={cn('flex items-center gap-2', className)}>
      <AnimatePresence mode="wait">
        <motion.div
          key={status}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {statusIcon(status, localStatus)}
        </motion.div>
      </AnimatePresence>
      <span className="hidden text-xs text-muted-foreground sm:inline">{label}</span>
      {naoCopiado && status !== 'saving' && (
        <Badge variant="outline" className="h-5 text-[10px]">
          Não salvo
        </Badge>
      )}
    </div>
  );
});

function AutoSaveIndicator({
  status,
  lastSaved,
  localStatus,
  hasChanges,
  onServerSaved,
  error,
  className,
}: {
  status: SaveStatus;
  lastSaved: Date | null;
  localStatus: LocalStatus;
  hasChanges: boolean;
  onServerSaved: boolean;
  error: Error | null;
  className?: string;
}) {
  const label = statusText({ status, localStatus, hasChanges, onServerSaved, lastSaved });
  const naoCopiado = !onServerSaved && hasChanges;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <AutoSaveTrigger {...{ status, label, localStatus, naoCopiado, className }} />
      </TooltipTrigger>
      <AutoSaveDetails
        label={label}
        error={error}
        lastSaved={lastSaved}
        onServerSaved={onServerSaved}
      />
    </Tooltip>
  );
}

interface DraftLifecycleArgs {
  data: unknown;
  storageKey: string;
  lastError: unknown;
  restore: () => unknown;
  onChange?: (hasUnsavedChanges: boolean) => void;
  onRestore?: (data: Record<string, unknown>) => void;
  setStatus: (status: SaveStatus) => void;
  setLocalStatus: (status: LocalStatus) => void;
  enabled: boolean;
}

/** Marca edição pendente e, quando desligado, devolve o estado neutro. */
function useHasChanges({
  data,
  enabled,
  initialDataRef,
  onChange,
  setStatus,
  setLocalStatus,
}: {
  data: unknown;
  enabled: boolean;
  initialDataRef: MutableRefObject<string | null>;
  onChange?: (hasUnsavedChanges: boolean) => void;
  setStatus: (status: SaveStatus) => void;
  setLocalStatus: (status: LocalStatus) => void;
}): boolean {
  const [hasChanges, setHasChanges] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setHasChanges(false);
      onChange?.(false);
      setStatus('idle');
      return;
    }
    const changed = JSON.stringify(data) !== initialDataRef.current;
    setHasChanges(changed);
    onChange?.(changed);
    if (changed) {
      setStatus(navigator.onLine ? 'saving' : 'offline');
      setLocalStatus('aguardando');
    }
  }, [data, enabled, initialDataRef, onChange, setStatus, setLocalStatus]);
  return hasChanges;
}

function useDraftRestore({
  storageKey,
  restore,
  currentDataRef,
  onRestoreRef,
  enabled,
}: {
  storageKey: string;
  restore: () => unknown;
  currentDataRef: MutableRefObject<unknown>;
  onRestoreRef: MutableRefObject<((data: Record<string, unknown>) => void) | undefined>;
  enabled: boolean;
}) {
  useEffect(() => {
    if (!enabled) return;
    const restoreDraft = onRestoreRef.current;
    const draft = restoreDraft ? restore() : null;
    if (
      restoreDraft &&
      draft &&
      typeof draft === 'object' &&
      !Array.isArray(draft) &&
      JSON.stringify(draft) !== JSON.stringify(currentDataRef.current)
    )
      restoreDraft(draft as Record<string, unknown>);
  }, [enabled, restore, storageKey, currentDataRef, onRestoreRef]);
}

function useDraftLifecycle(args: DraftLifecycleArgs): boolean {
  const { data, restore, onChange, onRestore, setStatus, enabled } = args;
  const { storageKey } = args;
  const { lastError } = args;
  const { setLocalStatus } = args;
  const initialDataRef = useRef<string | null>(null);
  const currentDataRef = useRef(data);
  const onRestoreRef = useRef(onRestore);
  currentDataRef.current = data;
  onRestoreRef.current = onRestore;
  useEffect(() => {
    initialDataRef.current = enabled ? JSON.stringify(currentDataRef.current) : null;
  }, [enabled, storageKey, initialDataRef]);
  useEffect(() => {
    if (enabled && lastError) {
      const mensagem = lastError instanceof Error ? lastError.message : '';
      const conflito = mensagem.includes(CONFLICT_MESSAGE_FRAGMENT);
      setStatus(conflito ? 'conflict' : 'error');
      setLocalStatus(conflito ? 'conflito' : 'erro');
    }
  }, [enabled, lastError, setStatus, setLocalStatus]);
  useDraftRestore({ storageKey, restore, currentDataRef, onRestoreRef, enabled });
  return useHasChanges({ data, enabled, initialDataRef, onChange, setStatus, setLocalStatus });
}

function chaveDoRascunho(args: {
  scopeId?: string | null;
  quoteId?: string;
  enabled: boolean;
  draftId: string | null;
}): string {
  const { scopeId, quoteId, enabled, draftId } = args;
  // Orçamento já gravado continua no mesmo rascunho mesmo quando a tela trava.
  if (scopeId && quoteId) return `quote:${scopeId}:${quoteId}`;
  if (enabled && scopeId && draftId) return `draft:${scopeId}:${draftId}`;
  return '';
}

function useQuoteAutoSaveState({
  quoteId,
  scopeId,
  enabled = true,
  data,
  onChange,
  onRestore,
}: QuoteAutoSaveProps) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [localStatus, setLocalStatus] = useState<LocalStatus>('aguardando');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const draftId = useScopedQuoteDraftId(enabled, scopeId, quoteId);
  // A chave de um orçamento já gravado não depende de `enabled`: quando a tela
  // deixa de ser editável, a última gravação local ainda precisa cair no mesmo
  // rascunho (o que foi digitado durante o envio). Um rascunho novo só existe
  // enquanto a persistência está ligada.
  const storageKey = chaveDoRascunho({ scopeId, quoteId, enabled, draftId });
  const persistenceEnabled = enabled && Boolean(storageKey);
  const { restore, lastError } = useAutoSave({
    key: storageKey,
    data,
    enabled: persistenceEnabled,
    onSave: () => {
      setLastSaved(new Date());
      setLocalStatus('local');
      setStatus('saved');
      setTimeout(() => setStatus('idle'), 2000);
    },
    onError: () => {
      setLocalStatus('erro');
      setStatus('error');
    },
  });
  const hasUnsavedChanges = useDraftLifecycle({
    data,
    storageKey,
    lastError,
    restore,
    onChange,
    onRestore,
    setStatus,
    setLocalStatus,
    enabled: persistenceEnabled,
  });
  return { status, localStatus, lastSaved, hasUnsavedChanges, lastError, enabled };
}

export function QuoteAutoSave(props: QuoteAutoSaveProps) {
  const {
    status,
    localStatus,
    lastSaved,
    hasUnsavedChanges,
    lastError,
    enabled = true,
  } = useQuoteAutoSaveState(props);
  if (!enabled) return null;
  return (
    <AutoSaveIndicator
      status={status}
      lastSaved={lastSaved}
      localStatus={localStatus}
      hasChanges={hasUnsavedChanges}
      onServerSaved={props.onServerSaved ?? false}
      error={lastError}
      className={props.className}
    />
  );
}
