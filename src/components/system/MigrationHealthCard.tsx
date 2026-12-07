/**
 * Cartão de integridade de migrations da tela `/status`.
 *
 * A edge function `migration-health-check` existia publicada e sem nenhum
 * chamador: verificava enums de papel, RLS e existência de tabelas críticas,
 * mas ninguém consumia o resultado (ADM/EDG-49). Este cartão é o consumidor.
 */
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DatabaseZap, ShieldCheck, ShieldAlert, Lock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export interface MigrationHealthResult {
  migration_applied: boolean;
  error?: string;
  details?: {
    roles?: string[] | null;
    tables?: { table: string; exists: boolean; error_code?: string | null }[];
    rls?: { table_name: string; rls_enabled: boolean }[] | null;
    error_codes?: string[];
  };
}

type Consulta = { estado: 'ok' | 'pendente' | 'restrito'; resultado: MigrationHealthResult | null; mensagem: string };

function isPermissionDenied(error: unknown): boolean {
  const contexto = (error as { context?: { status?: number } } | null)?.context;
  return contexto?.status === 401 || contexto?.status === 403;
}

async function consultarIntegridade(): Promise<Consulta> {
  const { data, error } = await supabase.functions.invoke<MigrationHealthResult>('migration-health-check');
  if (error) {
    if (isPermissionDenied(error)) {
      return { estado: 'restrito', resultado: null, mensagem: 'Disponível apenas para perfil dev' };
    }
    return { estado: 'pendente', resultado: null, mensagem: 'Verificação indisponível no momento' };
  }
  if (!data) return { estado: 'pendente', resultado: null, mensagem: 'Sem resposta do verificador' };
  return {
    estado: data.migration_applied ? 'ok' : 'pendente',
    resultado: data,
    mensagem: data.migration_applied
      ? 'Enums, RLS e tabelas críticas conferidos'
      : 'Alguma migration não está aplicada',
  };
}

const VARIANTE = { ok: 'default', pendente: 'destructive', restrito: 'secondary' } as const;

function Icone({ estado }: { estado: Consulta['estado'] }) {
  if (estado === 'ok') return <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />;
  if (estado === 'restrito') return <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />;
  return <ShieldAlert className="h-4 w-4 text-destructive" aria-hidden />;
}

function Detalhes({ resultado }: { resultado: MigrationHealthResult }) {
  const tabelas = resultado.details?.tables ?? [];
  const papeis = resultado.details?.roles ?? [];
  const codigos = resultado.details?.error_codes ?? [];
  return (
    <dl className="space-y-1 text-xs text-muted-foreground">
      <div className="flex gap-2">
        <dt className="font-medium">Papéis:</dt>
        <dd>{papeis.length > 0 ? papeis.join(', ') : 'não retornados'}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="font-medium">Tabelas:</dt>
        <dd>
          {tabelas.length > 0
            ? tabelas.map((t) => `${t.table}${t.exists ? '' : ' (ausente)'}`).join(', ')
            : 'não retornadas'}
        </dd>
      </div>
      {codigos.length > 0 && (
        <div className="flex gap-2">
          <dt className="font-medium">Códigos de erro:</dt>
          <dd className="font-mono">{codigos.join(', ')}</dd>
        </div>
      )}
    </dl>
  );
}

const ROTULO = { ok: 'OK', restrito: 'Restrito', pendente: 'Atenção' } as const;

function Corpo({ consulta }: { consulta: Consulta }) {
  return (
    <CardContent className="space-y-2">
      <p className="flex items-center gap-2 text-sm">
        <Icone estado={consulta.estado} />
        {consulta.mensagem}
      </p>
      {consulta.resultado?.details && <Detalhes resultado={consulta.resultado} />}
    </CardContent>
  );
}

/** Converte o resultado da query (carregando, erro, dados) na consulta exibida. */
function resolverConsulta(data: Consulta | undefined, isError: boolean): Consulta {
  if (isError) return { estado: 'pendente', resultado: null, mensagem: 'Falha ao consultar o verificador' };
  return data ?? { estado: 'pendente', resultado: null, mensagem: 'Verificando...' };
}

export function MigrationHealthCard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['migration-health-check'],
    queryFn: consultarIntegridade,
    staleTime: 60_000,
    retry: false,
  });
  const consulta = resolverConsulta(data, isError);

  return (
    <Card data-testid="migration-health-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <DatabaseZap className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          Integridade de migrations
          {!isLoading && (
            <Badge variant={VARIANTE[consulta.estado]} className="ml-auto" data-testid="migration-health-badge">
              {ROTULO[consulta.estado]}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      {isLoading ? (
        <CardContent>
          <Skeleton className="h-8 w-full" />
        </CardContent>
      ) : (
        <Corpo consulta={consulta} />
      )}
    </Card>
  );
}
