import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  useAttachmentRetention,
  useRestaurarAnexo,
  useRevogarAnexo,
  type RetencaoAnexo,
} from "@/hooks/sicoob/useAttachmentRetention";
import { MOTIVOS_REVOGACAO, ROTULO_MOTIVO_REVOGACAO } from "@/lib/sicoob/storage-retention";

interface Props {
  bucket: string;
  path: string;
  rotulo: string;
  podeGerenciar: boolean;
}

function descricaoPrazo(dias: number | null): string {
  if (dias === null) return "sem prazo declarado";
  if (dias <= 0) return "prazo vencido";
  return `expurgo em ${dias} dia(s)`;
}

function LinhaEstado({ data }: { data: RetencaoAnexo }) {
  const revogado = Boolean(data.revoked_at);
  return (
    <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
      <Badge variant={revogado ? "destructive" : "secondary"}>{revogado ? "Revogado" : "Vigente"}</Badge>
      <span>{descricaoPrazo(data.dias_restantes)}</span>
      {data.guarda_legal && <span>· guarda legal de 5 anos</span>}
      {data.expurgo_em && <span>· expurgo {new Date(data.expurgo_em).toLocaleDateString("pt-BR")}</span>}
      {revogado && data.motivo && (
        <span>
          · {ROTULO_MOTIVO_REVOGACAO[data.motivo as keyof typeof ROTULO_MOTIVO_REVOGACAO] ?? data.motivo}
        </span>
      )}
    </div>
  );
}

function FormRevogacao({ bucket, path }: { bucket: string; path: string }) {
  const revogar = useRevogarAnexo();
  const [motivo, setMotivo] = useState<string>(MOTIVOS_REVOGACAO[0]);
  const [detalhe, setDetalhe] = useState("");
  return (
    <div className="space-y-2">
      <div>
        <Label htmlFor={`motivo-${path}`}>Motivo</Label>
        <Select value={motivo} onValueChange={setMotivo}>
          <SelectTrigger id={`motivo-${path}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MOTIVOS_REVOGACAO.map((m) => (
              <SelectItem key={m} value={m}>
                {ROTULO_MOTIVO_REVOGACAO[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Textarea
        placeholder="Detalhe para a trilha de auditoria"
        value={detalhe}
        onChange={(e) => setDetalhe(e.target.value)}
      />
      <p className="text-muted-foreground">
        O arquivo sai de circulação mas permanece recuperável por 30 dias.
      </p>
      <Button
        size="sm"
        variant="destructive"
        disabled={revogar.isPending}
        onClick={() => revogar.mutate({ bucket, path, motivo, detalhe })}
      >
        Revogar
      </Button>
    </div>
  );
}

function BotaoRestaurar({ bucket, path, carenciaOk }: { bucket: string; path: string; carenciaOk: boolean }) {
  const restaurar = useRestaurarAnexo();
  return (
    <Button
      size="sm"
      disabled={!carenciaOk || restaurar.isPending}
      onClick={() => restaurar.mutate({ bucket, path })}
    >
      {carenciaOk ? "Desfazer revogação" : "Carência vencida"}
    </Button>
  );
}

function Acoes({ bucket, path, data }: { bucket: string; path: string; data: RetencaoAnexo }) {
  const [aberto, setAberto] = useState(false);
  if (data.revoked_at) {
    const carenciaOk = new Date(data.revoked_at).getTime() >= Date.now() - 30 * 86_400_000;
    return <BotaoRestaurar bucket={bucket} path={path} carenciaOk={carenciaOk} />;
  }
  if (aberto) return <FormRevogacao bucket={bucket} path={path} />;
  return (
    <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
      Revogar acesso
    </Button>
  );
}

export function AttachmentRetentionCard({ bucket, path, rotulo, podeGerenciar }: Props) {
  const { data, isLoading } = useAttachmentRetention(bucket, path);
  if (isLoading || !data) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Guarda do anexo — {rotulo}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <LinhaEstado data={data} />
        {podeGerenciar && <Acoes bucket={bucket} path={path} data={data} />}
      </CardContent>
    </Card>
  );
}