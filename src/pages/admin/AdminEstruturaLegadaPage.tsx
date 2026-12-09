import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { PageSEO } from '@/components/seo/PageSEO';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  SITUACAO_LABELS,
  useEstruturaLegada,
  type EstruturaLegada,
  type TabelaLegadaResumo,
} from '@/hooks/useEstruturaLegada';

const MODELO_ATUAL_LINKS = [
  { chave: 'centrais', rotulo: 'Centrais', href: '/admin/centrais' },
  { chave: 'cooperativas', rotulo: 'Singulares (cooperativas)', href: '/admin/singulares' },
  { chave: 'postos', rotulo: 'Postos de Atendimento', href: '/admin/pas' },
] as const;

function ModeloAtual({ modelo }: { modelo: EstruturaLegada['modelo_atual'] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {MODELO_ATUAL_LINKS.map(({ chave, rotulo, href }) => (
        <Card key={chave}>
          <CardHeader className="pb-2">
            <CardDescription>{rotulo}</CardDescription>
            <CardTitle className="text-3xl">{modelo[chave]}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link to={href} className="text-sm text-primary underline-offset-4 hover:underline">
              Abrir cadastro
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ConclusaoBadge({ tabela }: { tabela: TabelaLegadaResumo }) {
  if (tabela.vazia_sem_dependentes) return <Badge variant="secondary">Vazia e sem dependentes</Badge>;
  if (tabela.linhas > 0) return <Badge variant="destructive">Tem dados: reconciliar</Badge>;
  return <Badge variant="outline">Vazia, com dependentes</Badge>;
}

function TabelasLegadas({ tabelas }: { tabelas: TabelaLegadaResumo[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Tabelas legadas</CardTitle>
        <CardDescription>
          Só leitura. Nenhuma é apagada ou alterada por esta tela; remover uma tabela vazia é decisão do dono.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tabela legada</TableHead>
              <TableHead>Vale hoje</TableHead>
              <TableHead className="text-right">Linhas</TableHead>
              <TableHead className="text-right">FKs de entrada</TableHead>
              <TableHead className="text-right">Views</TableHead>
              <TableHead>Conclusão</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tabelas.map((t) => (
              <TableRow key={t.tabela}>
                <TableCell className="font-mono text-sm">{t.tabela}</TableCell>
                <TableCell className="font-mono text-sm">{t.substituta}</TableCell>
                <TableCell className="text-right">{t.linhas}</TableCell>
                <TableCell className="text-right">{t.dependentes_fk}</TableCell>
                <TableCell className="text-right">{t.dependentes_views}</TableCell>
                <TableCell>
                  <ConclusaoBadge tabela={t} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-3 text-xs text-muted-foreground">
          O banco não rastreia funções nem edge functions que citem uma tabela pelo nome; essa checagem foi feita no
          código do repositório.
        </p>
      </CardContent>
    </Card>
  );
}

function Divergencias({ dados }: { dados: EstruturaLegada }) {
  const { divergencias, divergencias_total: total } = dados;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Divergências contra o modelo atual</CardTitle>
        <CardDescription>
          Linhas legadas cujo código não bate com uma singular ou posto vivo (comparação sem caixa e sem espaços).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {divergencias.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">
            Nenhuma divergência: as tabelas legadas não têm linha fora do modelo atual.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tabela legada</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {divergencias.map((d) => (
                  <TableRow key={`${d.tabela}-${d.id}`}>
                    <TableCell className="font-mono text-sm">{d.tabela}</TableCell>
                    <TableCell className="font-mono text-sm">{d.codigo ?? '—'}</TableCell>
                    <TableCell>{d.nome ?? '—'}</TableCell>
                    <TableCell>{SITUACAO_LABELS[d.situacao] ?? d.situacao}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {total > divergencias.length && (
              <p className="mt-3 text-sm text-muted-foreground">
                Mostrando {divergencias.length} de {total} divergências.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function LoadingBlocks() {
  return (
    <div className="space-y-3" role="status" aria-label="Carregando reconciliação">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function LoadError({ error, retrying, onRetry }: { error: unknown; retrying: boolean; onRetry: () => void }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>Não foi possível carregar a reconciliação</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>{error instanceof Error ? error.message : 'Erro desconhecido.'}</p>
        <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export default function AdminEstruturaLegadaPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useEstruturaLegada();

  return (
    <div className="mx-auto w-full max-w-[1920px] animate-fade-in space-y-3 px-3 py-3 pb-24 sm:space-y-4 sm:px-4 sm:py-4 md:pb-6 lg:px-6 xl:px-8">
      <PageSEO
        title="Estrutura legada"
        description="Reconciliação das tabelas legadas de singulares com o modelo atual."
        path="/admin/estrutura-legada"
        noIndex
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Estrutura legada</h1>
          <p className="text-muted-foreground">
            Compara <code>singulares</code>, <code>pa_singularidades</code> e <code>pontos_atendimento</code> com
            Centrais, Singulares e Postos vivos. Somente leitura.
          </p>
          {data?.gerado_em && (
            <p className="text-xs text-muted-foreground">
              Gerado em {format(new Date(data.gerado_em), 'dd/MM/yyyy HH:mm:ss', { locale: ptBR })}
            </p>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
          Atualizar
        </Button>
      </div>
      {isLoading ? (
        <LoadingBlocks />
      ) : isError ? (
        <LoadError error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : data ? (
        <>
          <ModeloAtual modelo={data.modelo_atual} />
          <TabelasLegadas tabelas={data.tabelas} />
          <Divergencias dados={data} />
        </>
      ) : null}
    </div>
  );
}
