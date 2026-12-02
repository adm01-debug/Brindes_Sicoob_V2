import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, X } from 'lucide-react';
import { useSecretsManager } from '@/hooks/useSecretsManager';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface CredentialsChangedBannerProps {
  /** Callback executed in parallel with cache invalidation + secret list refresh. */
  onRefreshed?: () => void | Promise<void>;
}

interface PendingChange {
  count: number;
  lastEvent: 'INSERT' | 'UPDATE' | 'DELETE';
  lastName: string | null;
  lastAt: number;
}

type SecretRow = { name: string; updated_at?: string | null };
type Snapshot = Map<string, string>;
type Listar = () => Promise<SecretRow[] | undefined>;

/** Intervalo de revalidação enquanto a aba está visível. */
const REVALIDATE_MS = 60_000;

/** nome -> updated_at, a forma comparável de uma listagem. */
function snapshotOf(secrets: SecretRow[]): Snapshot {
  return new Map(secrets.map((s) => [s.name, s.updated_at ?? '']));
}

/** Compara duas listagens e resume em quantas mudanças e qual foi a última. */
export function diffSnapshots(previous: Snapshot, current: Snapshot) {
  let changes = 0;
  let lastEvent: PendingChange['lastEvent'] = 'UPDATE';
  let lastName: string | null = null;

  for (const [name, updatedAt] of current) {
    const known = previous.has(name);
    if (known && previous.get(name) === updatedAt) continue;
    changes += 1;
    lastEvent = known ? 'UPDATE' : 'INSERT';
    lastName = name;
  }
  for (const name of previous.keys()) {
    if (current.has(name)) continue;
    changes += 1;
    lastEvent = 'DELETE';
    lastName = name;
  }

  return { changes, lastEvent, lastName };
}

/**
 * Relê a listagem e atualiza a baseline. Devolve `'sem-dados'` quando a resposta
 * veio vazia tendo baseline não vazia (o hook devolve [] em erro de rede ou
 * permissão: não é exclusão), `null` quando nada mudou, e o resumo da mudança
 * quando mudou.
 */
async function revalidarUmaVez(list: Listar, baselineRef: { current: Snapshot | null }) {
  const secrets = await list();
  if (!Array.isArray(secrets)) return null;
  const previous = baselineRef.current;
  if (previous && previous.size > 0 && secrets.length === 0) return 'sem-dados' as const;
  baselineRef.current = snapshotOf(secrets);
  if (!previous) return null;
  const resumo = diffSnapshots(previous, baselineRef.current);
  return resumo.changes === 0 ? null : resumo;
}

/**
 * Observa mudanças nas credenciais pela listagem do `secrets-manager`, que
 * devolve apenas `name`/`masked_suffix`/`length`/`updated_at` — nunca o valor.
 *
 * NÃO assine `postgres_changes` em `public.integration_credentials`: a tabela
 * viaja no canal com a linha completa, o que entregaria `secret_value` em texto
 * puro ao navegador antes de qualquer filtro de JavaScript.
 */
function useCredentialChangeWatcher(list: Listar) {
  const [pending, setPending] = useState<PendingChange | null>(null);
  const baselineRef = useRef<Snapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const start = () => {
      stop();
      timer = setInterval(() => void revalidate(), REVALIDATE_MS);
    };

    const revalidate = async () => {
      const resumo = await revalidarUmaVez(list, baselineRef);
      if (cancelled || resumo === null) return;
      if (resumo === 'sem-dados') return stop();
      setPending((prev) => ({
        count: (prev?.count ?? 0) + resumo.changes,
        lastEvent: resumo.lastEvent,
        lastName: resumo.lastName,
        lastAt: Date.now(),
      }));
    };

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return stop();
      void revalidate();
      start();
    };

    void revalidate();
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [list]);

  return { pending, setPending, baselineRef };
}

/** Invalida o cache do servidor, relê a listagem e dispara o callback da página. */
function useCredentialsRefresh(
  onRefreshed: CredentialsChangedBannerProps['onRefreshed'],
  baselineRef: { current: Snapshot | null },
  setPending: (value: PendingChange | null) => void,
) {
  const { refreshCache, list } = useSecretsManager();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const onRefreshedRef = useRef(onRefreshed);

  useEffect(() => {
    onRefreshedRef.current = onRefreshed;
  }, [onRefreshed]);

  const refresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    const startedAt = Date.now();
    try {
      const [cacheRes, listRes, hookRes] = await Promise.allSettled([
        refreshCache(),
        list(),
        Promise.resolve().then(() => onRefreshedRef.current?.()),
      ]);
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      const cacheOk = cacheRes.status === 'fulfilled' && cacheRes.value.ok;
      const listOk = listRes.status === 'fulfilled';
      const credCount = listOk && Array.isArray(listRes.value) ? listRes.value.length : 0;
      const okCount = [cacheOk, listOk, hookRes.status === 'fulfilled'].filter(Boolean).length;

      if (listOk && Array.isArray(listRes.value)) {
        baselineRef.current = snapshotOf(listRes.value);
      }
      if (okCount === 3) {
        toast.success('Status e cards atualizados', {
          description: `Cache invalidado · ${credCount} credenciais relidas (${elapsed}s)`,
        });
        setPending(null);
      } else {
        toast.warning('Atualização parcial', {
          description: `Algumas operações falharam (${elapsed}s)`,
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, refreshCache, list, baselineRef, setPending]);

  return { isRefreshing, refresh };
}

function descreverMudanca(pending: PendingChange) {
  const eventLabel =
    pending.lastEvent === 'INSERT'
      ? 'criada'
      : pending.lastEvent === 'DELETE'
        ? 'removida'
        : 'alterada';
  return pending.count === 1
    ? `Credencial ${pending.lastName ? `"${pending.lastName}" ` : ''}${eventLabel} no banco.`
    : `${pending.count} alterações detectadas em credenciais (última: ${pending.lastName ?? '—'}, ${eventLabel}).`;
}

/**
 * Exibe uma faixa de aviso com um botão de atualização imediata sempre que
 * credenciais são inseridas, alteradas ou removidas no banco. Garante que a UI
 * do /admin/conexoes reflete o estado real do banco sem depender do refresh
 * manual — e sem que o valor do segredo trafegue até o navegador.
 */
export function CredentialsChangedBanner({ onRefreshed }: CredentialsChangedBannerProps) {
  const { list } = useSecretsManager();
  const { pending, setPending, baselineRef } = useCredentialChangeWatcher(list);
  const { isRefreshing, refresh } = useCredentialsRefresh(onRefreshed, baselineRef, setPending);

  if (!pending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm"
    >
      <RefreshCw
        className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foreground">Credenciais alteradas no banco</p>
        <p className="truncate text-xs text-muted-foreground">{descreverMudanca(pending)}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="default"
        onClick={() => void refresh()}
        disabled={isRefreshing}
        aria-label="Recarregar status e cards agora"
      >
        {isRefreshing ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="mr-1 h-4 w-4" />
        )}
        {isRefreshing ? 'Atualizando…' : 'Atualizar agora'}
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-7 w-7"
        onClick={() => setPending(null)}
        aria-label="Dispensar aviso"
        disabled={isRefreshing}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
