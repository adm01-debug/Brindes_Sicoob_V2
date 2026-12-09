import { AlertTriangle, CheckCircle2, ExternalLink, GitPullRequest, Loader2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  useGitHubConfigDrift,
  type ArquivoConfig,
  type ConferenciaConfig,
  type PrDeCorrecao,
} from '@/hooks/useGitHubConfigDrift';

const ROTULO: Record<ArquivoConfig['status'], string> = {
  em_dia: 'Em dia',
  divergente: 'Divergente',
  erro: 'Erro',
};

function StatusBadge({ status }: { status: ArquivoConfig['status'] }) {
  if (status === 'em_dia') {
    return (
      <Badge variant="outline" className="gap-1 border-success/40 bg-success/10 text-success">
        <CheckCircle2 className="h-3 w-3" /> {ROTULO[status]}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 border-destructive/40 bg-destructive/10 text-destructive">
      {status === 'erro' ? <XCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {ROTULO[status]}
    </Badge>
  );
}

function ErroAlert({ titulo, mensagem }: { titulo: string; mensagem: string }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{titulo}</AlertTitle>
      <AlertDescription>{mensagem}</AlertDescription>
    </Alert>
  );
}

function ListaDeArquivos({ conferencia }: { conferencia: ConferenciaConfig }) {
  return (
    <>
      <p className="text-xs text-muted-foreground">
        Repositório <span className="font-mono">{conferencia.repo}</span>, branch{' '}
        <span className="font-mono">{conferencia.branch_padrao}</span>
      </p>
      <ul className="divide-y rounded-md border bg-card">
        {conferencia.arquivos.map((a) => (
          <li key={a.arquivo} className="flex items-start justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="font-mono text-xs">{a.arquivo}</p>
              {a.problemas.map((p) => (
                <p key={p} className="text-xs text-muted-foreground">
                  {p}
                </p>
              ))}
            </div>
            <StatusBadge status={a.status} />
          </li>
        ))}
      </ul>
    </>
  );
}

function BotaoAbrirPr({
  conferencia,
  divergentes,
  abrindo,
  onConfirmar,
}: {
  conferencia: ConferenciaConfig;
  divergentes: ArquivoConfig[];
  abrindo: boolean;
  onConfirmar: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={abrindo}>
          {abrindo ? (
            <>
              <Loader2 className="mr-1 h-4 w-4 animate-spin" /> Abrindo PR…
            </>
          ) : (
            'Abrir PR de correção'
          )}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Abrir PR de correção?</AlertDialogTitle>
          <AlertDialogDescription>
            Cria uma branch nova em {conferencia.repo} com o ajuste de{' '}
            {divergentes.map((d) => d.arquivo).join(' e ')} e abre uma PR para {conferencia.branch_padrao}. A
            branch padrão não é alterada; o merge continua sendo seu. No máximo uma PR a cada 5 minutos.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirmar}>Abrir PR</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function PrCriada({ pr }: { pr: PrDeCorrecao }) {
  return (
    <p className="text-xs">
      PR #{pr.pr_numero} aberta:{' '}
      <a
        href={pr.pr_url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-mono text-primary underline"
      >
        {pr.branch} <ExternalLink className="h-3 w-3" />
      </a>
    </p>
  );
}

function Resultado({
  conferencia,
  abrindo,
  onAbrir,
}: {
  conferencia: ConferenciaConfig;
  abrindo: boolean;
  onAbrir: () => void;
}) {
  const divergentes = conferencia.arquivos.filter((a) => a.status === 'divergente');
  const tudoEmDia = conferencia.arquivos.every((a) => a.status === 'em_dia');
  return (
    <div className="space-y-2">
      <ListaDeArquivos conferencia={conferencia} />
      {divergentes.length > 0 ? (
        <BotaoAbrirPr
          conferencia={conferencia}
          divergentes={divergentes}
          abrindo={abrindo}
          onConfirmar={onAbrir}
        />
      ) : (
        <p className="text-xs text-muted-foreground">
          {tudoEmDia
            ? 'Nenhuma divergência.'
            : 'Nenhuma divergência corrigível automaticamente; os arquivos com erro precisam de ajuste manual.'}
        </p>
      )}
    </div>
  );
}

/**
 * Conferência de configuração do repositório (tsconfig.node.json e script
 * build:dev). "Conferir agora" só lê o GitHub; "Abrir PR de correção" cria uma
 * branch nova e uma PR — nunca altera a branch padrão. Somente dev (a página
 * /admin/conexoes já exige papel dev + aal2; a edge repete a checagem).
 */
export function GitHubConfigDriftPanel() {
  const { conferir, abrirPr } = useGitHubConfigDrift();
  const conferencia = conferir.data;

  const abrir = () =>
    abrirPr.mutate(undefined, {
      onSuccess: (r) => {
        toast.success('PR de correção aberta', { description: `#${r.pr_numero} em ${r.repo}` });
        conferir.mutate();
      },
      onError: (e) => toast.error('Não foi possível abrir a PR', { description: e.message }),
    });

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitPullRequest className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium">Conferência de configuração do repositório</p>
        </div>
        <Button size="sm" onClick={() => conferir.mutate()} disabled={conferir.isPending || abrirPr.isPending}>
          {conferir.isPending ? (
            <>
              <Loader2 className="mr-1 h-4 w-4 animate-spin" /> Conferindo…
            </>
          ) : (
            'Conferir agora'
          )}
        </Button>
      </div>

      {!conferencia && !conferir.isPending && !conferir.error && (
        <p className="text-xs text-muted-foreground">
          Lê tsconfig.node.json e o script build:dev no GitHub e mostra o que está fora do esperado. Nada é
          alterado até você pedir a PR de correção.
        </p>
      )}
      {conferir.error && <ErroAlert titulo="Falha na conferência" mensagem={conferir.error.message} />}
      {conferencia && <Resultado conferencia={conferencia} abrindo={abrirPr.isPending} onAbrir={abrir} />}
      {abrirPr.error && <ErroAlert titulo="Falha ao abrir a PR" mensagem={abrirPr.error.message} />}
      {abrirPr.data && <PrCriada pr={abrirPr.data} />}
    </div>
  );
}
