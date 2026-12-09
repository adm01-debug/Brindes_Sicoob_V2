import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, Loader2, Users } from 'lucide-react';
import { toast } from 'sonner';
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabaseUrl } from '@/integrations/supabase/client';
import { runFixedUsersSeed, type FixedSeedReport } from '@/lib/qa-seed';

const PROJETO_OFICIAL = 'cfmzkthhgliqelozlmwu';

function projetoAtual(): string {
  try {
    return new URL(supabaseUrl).hostname.split('.')[0] ?? supabaseUrl;
  } catch {
    return supabaseUrl;
  }
}

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <div>
      <p className="text-xs font-medium">
        {titulo} ({itens.length})
      </p>
      <p className="break-all font-mono text-xs text-muted-foreground">
        {itens.length ? itens.join(', ') : 'nenhum'}
      </p>
    </div>
  );
}

function Relatorio({ relatorio }: { relatorio: FixedSeedReport }) {
  return (
    <div className="space-y-2 rounded-md border bg-card p-3">
      <p className="text-xs font-semibold">Último seed fixo</p>
      <Lista titulo="Criados" itens={relatorio.recreated} />
      <Lista titulo="Atualizados (senha redefinida)" itens={relatorio.updated} />
      {relatorio.failures.length > 0 && (
        <Lista titulo="Falhas" itens={relatorio.failures.map((f) => f.email)} />
      )}
    </div>
  );
}

/**
 * Cria/atualiza a topologia fixa de teste Sicoob (Central > Singular > PA + 4 usuários)
 * pela edge `sicoob-seed`. Redefine a senha das contas de teste: pede confirmação e
 * mostra em qual projeto Supabase vai rodar. A rota já exige papel dev + aal2.
 */
export function FixedUsersSeedCard() {
  const projeto = projetoAtual();
  const oficial = projeto === PROJETO_OFICIAL;
  const seed = useMutation<FixedSeedReport, Error>({
    mutationFn: runFixedUsersSeed,
    onSuccess: (r) =>
      toast.success('Seed fixo executado', {
        description: `${r.recreated.length} criado(s), ${r.updated.length} atualizado(s).`,
      }),
    onError: (e) => toast.error('Falha ao executar o seed fixo', { description: e.message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4" /> Usuários de teste fixos
        </CardTitle>
        <CardDescription>
          Central, Singular e PA de teste com um usuário por nível (gerente_pa, comprador_singular,
          gestor_compras, supervisor) e verba mensal. Diferente do Seed QA acima, que cria cenários
          em qa_runs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Projeto:</span>
          <Badge variant={oficial ? 'destructive' : 'secondary'} className="font-mono">
            {projeto}
          </Badge>
          {oficial && <span className="text-destructive">banco oficial de produção</span>}
        </div>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={seed.isPending}>
              {seed.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Users className="mr-2 h-4 w-4" />
              )}
              Recriar usuários de teste fixos
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Recriar usuários de teste fixos?</AlertDialogTitle>
              <AlertDialogDescription>
                Cria os 4 usuários de teste que não existem e a Singular/PA de teste, e redefine a senha dos
                que já existem (nenhuma conta é apagada). Roda no projeto <span className="font-mono">{projeto}</span>
                {oficial ? ' (banco oficial de produção)' : ''}. Fica registrado na auditoria.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => seed.mutate()}>Recriar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {seed.error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Falha no seed fixo</AlertTitle>
            <AlertDescription>{seed.error.message}</AlertDescription>
          </Alert>
        )}

        {seed.data ? (
          <Relatorio relatorio={seed.data} />
        ) : (
          !seed.isPending &&
          !seed.error && <p className="text-xs text-muted-foreground">Nunca executado nesta sessão.</p>
        )}
      </CardContent>
    </Card>
  );
}
