/**
 * ExternalConnectionsSyncLogPanel
 *
 * Painel read-only, exibido na zona Saúde de /admin/conexoes, mostrando a
 * última execução de cada fonte de espelhamento de cadastro externo
 * (`sincronizar-cadastros-externos`, cron em migration
 * 20261203010000_espelho_de_cadastros_externos.sql): fornecedores e
 * transportadoras (Singu) e colaboradores (Departamento Pessoal). Ver DB-44
 * (docs/pendencias/DB-44-...md) — antes desta implementação, o único jeito
 * de saber se a sincronização estava rodando ou falhando era SQL direto.
 */
import { forwardRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { untypedFrom } from '@/lib/supabase-untyped';

interface SincronizacaoExecucao {
  id: string;
  fonte: 'singu' | 'departamento_pessoal';
  alvo: string;
  iniciado_em: string;
  finalizado_em: string | null;
  status: 'em_andamento' | 'sucesso' | 'parcial' | 'erro';
  registros_lidos: number;
  registros_gravados: number;
  registros_desativados: number;
  erro: string | null;
}

const ALVOS_MONITORADOS: Array<{ alvo: string; label: string; fonteLabel: string }> = [
  { alvo: 'espelho_fornecedores', label: 'Fornecedores', fonteLabel: 'Singu' },
  { alvo: 'espelho_transportadoras', label: 'Transportadoras', fonteLabel: 'Singu' },
  { alvo: 'espelho_colaboradores', label: 'Colaboradores', fonteLabel: 'Departamento Pessoal' },
];

function badgeVariant(
  status: SincronizacaoExecucao['status'],
): 'success' | 'destructive' | 'warning' | 'secondary' {
  if (status === 'sucesso') return 'success';
  if (status === 'erro') return 'destructive';
  if (status === 'parcial') return 'warning';
  return 'secondary';
}

async function fetchUltimasExecucoes(): Promise<Map<string, SincronizacaoExecucao>> {
  const { data, error } = await untypedFrom<SincronizacaoExecucao>('sincronizacoes_execucoes')
    .select('*')
    .order('iniciado_em', { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);

  const porAlvo = new Map<string, SincronizacaoExecucao>();
  for (const execucao of data ?? []) {
    if (!porAlvo.has(execucao.alvo)) {
      porAlvo.set(execucao.alvo, execucao);
    }
  }
  return porAlvo;
}

function LinhaExecucao({
  alvo,
  label,
  fonteLabel,
  execucao,
}: {
  alvo: string;
  label: string;
  fonteLabel: string;
  execucao: SincronizacaoExecucao | undefined;
}) {
  if (!execucao) {
    return (
      <li
        className="flex flex-wrap items-center justify-between gap-2 py-2"
        data-testid={`sync-log-${alvo}`}
      >
        <span>
          {label} <span className="text-muted-foreground">({fonteLabel})</span>
        </span>
        <Badge variant="secondary">nunca executado</Badge>
      </li>
    );
  }

  const quando = new Date(execucao.iniciado_em).toLocaleString('pt-BR');

  return (
    <li
      className="flex flex-wrap items-center justify-between gap-2 py-2"
      data-testid={`sync-log-${alvo}`}
    >
      <span>
        {label} <span className="text-muted-foreground">({fonteLabel})</span>
      </span>
      <span className="text-xs text-muted-foreground">{quando}</span>
      <span className="text-xs">
        {execucao.registros_gravados} gravados · {execucao.registros_desativados} desativados
        {execucao.status === 'em_andamento' ? '' : ` de ${execucao.registros_lidos} lidos`}
      </span>
      <Badge
        variant={badgeVariant(execucao.status)}
        className="h-5"
        title={execucao.erro ?? undefined}
      >
        {execucao.status}
      </Badge>
    </li>
  );
}

export const ExternalConnectionsSyncLogPanel = forwardRef<HTMLDivElement>((_props, ref) => {
  const {
    data: execucoesPorAlvo,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['connections-sync-log-externo'],
    queryFn: fetchUltimasExecucoes,
    refetchInterval: 60_000,
  });

  return (
    <Card ref={ref}>
      <CardHeader>
        <CardTitle className="text-base">Sincronização de cadastros externos</CardTitle>
        <CardDescription>
          Espelhamento somente leitura de fornecedores/transportadoras (Singu) e colaboradores
          (Departamento Pessoal) — nunca escreve na origem.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {isError && (
          <p className="text-sm text-destructive">
            Falha ao consultar o histórico de sincronização.
          </p>
        )}
        {!isLoading && !isError && (
          <ul className="divide-y text-xs">
            {ALVOS_MONITORADOS.map(({ alvo, label, fonteLabel }) => (
              <LinhaExecucao
                key={alvo}
                alvo={alvo}
                label={label}
                fonteLabel={fonteLabel}
                execucao={execucoesPorAlvo?.get(alvo)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
});

ExternalConnectionsSyncLogPanel.displayName = 'ExternalConnectionsSyncLogPanel';
