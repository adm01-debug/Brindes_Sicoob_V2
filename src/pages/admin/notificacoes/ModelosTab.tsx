import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useNotificationTemplates,
  type ModeloSalvoUi,
} from "@/hooks/useNotificationTemplates";
import {
  EVENTOS_NOTIFICACAO,
  type CanalModelo,
  type EventoNotificacao,
} from "@/lib/notification-template-render";
import { EditorDialog, ROTULO_CANAL, type Edicao } from "./EditorDialog";
import { EstadoDeErro } from "./EstadoDeErro";

const chaveDoEvento = (e: EventoNotificacao) => `${e.system}/${e.event_type}`;

function LinhaDoCanal({
  canal,
  salvo,
  onEditar,
}: {
  canal: CanalModelo;
  salvo: ModeloSalvoUi | undefined;
  onEditar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-sm">
        <span>{ROTULO_CANAL[canal]}</span>
        <Badge variant={salvo ? "default" : "secondary"}>
          {salvo ? "Modelo personalizado" : "Texto padrão do código"}
        </Badge>
      </div>
      <Button variant="outline" size="sm" onClick={onEditar}>
        {salvo ? "Editar" : "Personalizar"}
      </Button>
    </div>
  );
}

function CartaoDoEvento({
  evento,
  salvos,
  onEditar,
}: {
  evento: EventoNotificacao;
  salvos: ModeloSalvoUi[];
  onEditar: (edicao: Edicao) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{evento.rotulo}</CardTitle>
        <CardDescription>{chaveDoEvento(evento)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {evento.canais.map((canal) => {
          const salvo = salvos.find(
            (m) => m.system === evento.system && m.event_type === evento.event_type && m.channel === canal,
          );
          return <LinhaDoCanal key={canal} canal={canal} salvo={salvo} onEditar={() => onEditar({ evento, canal, salvo })} />;
        })}
      </CardContent>
    </Card>
  );
}

function ModelosLista({ salvos }: { salvos: ModeloSalvoUi[] }) {
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Cada evento tem um texto padrão no código. Personalize para trocar o texto sem deploy; se o modelo
        ficar inválido, a notificação sai com o texto padrão e nunca deixa de ser enviada.
      </p>
      {salvos.length === 0 && (
        <Alert>
          <AlertTitle>Nenhum modelo personalizado</AlertTitle>
          <AlertDescription>O sistema usa os textos padrão do código em todos os eventos abaixo.</AlertDescription>
        </Alert>
      )}
      {EVENTOS_NOTIFICACAO.map((evento) => (
        <CartaoDoEvento key={chaveDoEvento(evento)} evento={evento} salvos={salvos} onEditar={setEdicao} />
      ))}
      {edicao && (
        <EditorDialog
          key={`${chaveDoEvento(edicao.evento)}/${edicao.canal}`}
          edicao={edicao}
          onClose={() => setEdicao(null)}
          onSucesso={(mensagem) => toast.success(mensagem)}
          onErro={(mensagem) => toast.error(mensagem)}
        />
      )}
    </div>
  );
}

function ModelosCarregando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando modelos">
      {EVENTOS_NOTIFICACAO.map((e) => (
        <Skeleton key={chaveDoEvento(e)} className="h-28 w-full" />
      ))}
    </div>
  );
}

export function ModelosTab() {
  const { data, isLoading, isError, refetch } = useNotificationTemplates();
  if (isLoading) return <ModelosCarregando />;
  if (isError) return <EstadoDeErro titulo="Não foi possível carregar os modelos" onRetry={() => refetch()} />;
  return <ModelosLista salvos={data ?? []} />;
}
