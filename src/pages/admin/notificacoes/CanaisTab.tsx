import { Link } from "react-router-dom";
import { IfCanOpen } from "@/components/navigation/IfCanOpen";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useNotificationChannels, useSalvarCanal, type CanalSalvo } from "@/hooks/useNotificationChannels";
import { CANAIS_CATALOGO, type CanalCatalogoUi } from "@/lib/notification-channel-catalog";
import { EstadoDeErro } from "./EstadoDeErro";

function CanalCard({ canal, salvo }: { canal: CanalCatalogoUi; salvo: CanalSalvo | undefined }) {
  const salvar = useSalvarCanal();
  // Sem linha = ativo (as edges tratam assim). Sem entrega implementada = nunca ativo.
  const ativo = canal.entregaImplementada && (salvo ? salvo.is_active !== false : true);

  const alternar = (proximo: boolean) => {
    salvar.mutate(
      { name: canal.name, ativo: proximo },
      {
        onSuccess: () => toast.success(`${canal.rotulo} ${proximo ? "ativado" : "desativado"}`),
        onError: (erro) => toast.error(erro instanceof Error ? erro.message : "Não foi possível salvar o canal"),
      },
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">{canal.rotulo}</CardTitle>
          <CardDescription>{canal.descricao}</CardDescription>
        </div>
        <Switch
          checked={ativo}
          disabled={!canal.entregaImplementada || salvar.isPending}
          onCheckedChange={alternar}
          aria-label={`${canal.rotulo} ativo`}
        />
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="outline">Provedor: {canal.provedorRotulo}</Badge>
        {!canal.entregaImplementada ? (
          <Badge variant="secondary">Indisponível</Badge>
        ) : salvo ? (
          <Badge variant={ativo ? "default" : "destructive"}>{ativo ? "Ativo" : "Desativado"}</Badge>
        ) : (
          <Badge variant="secondary">Sem registro (padrão: ativo)</Badge>
        )}
      </CardContent>
    </Card>
  );
}

function CanaisCarregando() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Carregando canais">
      {CANAIS_CATALOGO.map((canal) => (
        <Skeleton key={canal.name} className="h-32 w-full" />
      ))}
    </div>
  );
}

function CanaisLista({ salvos }: { salvos: CanalSalvo[] }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Desligar um canal vale para toda a operação, acima da preferência de cada usuário. O sino do app é
        sempre entregue. Credenciais dos provedores ficam em{" "}
        <IfCanOpen to="/admin/conexoes" fallback="Conexões">
          <Link to="/admin/conexoes" className="underline">
            Conexões
          </Link>
        </IfCanOpen>{" "}
        e nunca neste cadastro.
      </p>
      {salvos.length === 0 && (
        <Alert>
          <AlertTitle>Nenhum canal registrado</AlertTitle>
          <AlertDescription>Todos os canais com entrega seguem ativos até alguém desligar um deles.</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {CANAIS_CATALOGO.map((canal) => (
          <CanalCard key={canal.name} canal={canal} salvo={salvos.find((c) => c.name === canal.name)} />
        ))}
      </div>
    </div>
  );
}

export function CanaisTab() {
  const { data, isLoading, isError, refetch } = useNotificationChannels();
  if (isLoading) return <CanaisCarregando />;
  if (isError) return <EstadoDeErro titulo="Não foi possível carregar os canais" onRetry={() => refetch()} />;
  return <CanaisLista salvos={data ?? []} />;
}
