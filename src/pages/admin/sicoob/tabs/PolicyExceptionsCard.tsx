import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, Ban, CheckCircle2, Clock3, Plus, ShieldAlert, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  useDecidirExcecao,
  useExpirarExcecoes,
  usePolicyExceptions,
  useRevogarExcecao,
  useSolicitarExcecao,
} from "@/hooks/sicoob/usePolicyExceptions";
import type { PolicyScope } from "@/services/sicoob/approvalPolicyService";
import {
  ESCOPOS_EXCECAO,
  estaVigente,
  podeDecidir,
  podeRevogar,
  rotuloTipo,
  TIPOS_EXCECAO,
  usosRestantes,
  validarSolicitacao,
  type EscopoExcecao,
  type ExcecaoPolitica,
  type StatusExcecao,
  type TipoExcecao,
} from "@/lib/sicoob/policyExceptions";

const formatDateTime = (value: string | null) => {
  if (!value) return "—";
  return format(new Date(value), "dd/MM/yyyy HH:mm", { locale: ptBR });
};

const toLocalInput = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const STATUS_LABEL: Record<StatusExcecao, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  pendente: { label: "Aguardando decisão", variant: "outline" },
  aprovada: { label: "Aprovada", variant: "default" },
  rejeitada: { label: "Rejeitada", variant: "destructive" },
  revogada: { label: "Revogada", variant: "secondary" },
  expirada: { label: "Expirada", variant: "secondary" },
};

function StatusBadge({ excecao, agora }: { excecao: ExcecaoPolitica; agora: Date }) {
  const vigente = estaVigente(excecao, agora);
  const meta = STATUS_LABEL[excecao.status];
  if (excecao.status === "aprovada") {
    return (
      <Badge variant={vigente ? "default" : "secondary"}>
        {vigente ? "Vigente" : "Aprovada (fora da janela)"}
      </Badge>
    );
  }
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

function NovaExcecaoDialog({
  open,
  scopes,
  temAutoridade,
  onOpenChange,
}: {
  open: boolean;
  scopes: PolicyScope[];
  temAutoridade: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tipo, setTipo] = useState<TipoExcecao>("autoaprovacao");
  const [escopo, setEscopo] = useState<EscopoExcecao>("cooperativa");
  const [cooperativaId, setCooperativaId] = useState<string>("");
  const [orderId, setOrderId] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [validaDe, setValidaDe] = useState(() => toLocalInput(new Date()));
  const [validaAte, setValidaAte] = useState(() => {
    const fim = new Date();
    fim.setDate(fim.getDate() + 7);
    return toLocalInput(fim);
  });
  const [limiteUsos, setLimiteUsos] = useState("");
  const solicitar = useSolicitarExcecao();

  const singulares = useMemo(
    () => scopes.filter((scope) => scope.cooperativeId !== null),
    [scopes],
  );

  const erro = validarSolicitacao({ tipo, justificativa, validaDe, validaAte, limiteUsos });

  const submeter = () => {
    if (erro) {
      toast.error(erro);
      return;
    }
    solicitar.mutate(
      {
        tipo,
        escopo,
        cooperativaId: singulares.find((scope) => scope.cooperativeId === cooperativaId)?.cooperativeId ?? null,
        paId: null,
        orderId: orderId.trim() === "" ? null : orderId.trim(),
        justificativa,
        validaDe,
        validaAte,
        limiteUsos,
      },
      {
        onSuccess: () => {
          toast.success(
            temAutoridade
              ? "Exceção registrada e aguardando decisão de outra pessoa."
              : "Exceção registrada. A Diretoria foi notificada pela fila de governança.",
          );
          setJustificativa("");
          setOrderId("");
          setLimiteUsos("");
          onOpenChange(false);
        },
        onError: (error: Error) => toast.error(error.message),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar exceção governada</DialogTitle>
          <DialogDescription>
            A exceção vale só dentro da janela informada, tem limite de usos e precisa da decisão de
            outra pessoa — quem registra não pode aprovar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="excecao-tipo">Tipo previsto na política</Label>
            <Select value={tipo} onValueChange={(value) => setTipo(value as TipoExcecao)}>
              <SelectTrigger id="excecao-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_EXCECAO.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {TIPOS_EXCECAO.find((item) => item.value === tipo)?.descricao}
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="excecao-escopo">Escopo</Label>
            <Select value={escopo} onValueChange={(value) => setEscopo(value as EscopoExcecao)}>
              <SelectTrigger id="excecao-escopo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESCOPOS_EXCECAO.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {escopo === "cooperativa" && (
            <div className="grid gap-2">
              <Label htmlFor="excecao-cooperativa">Cooperativa</Label>
              <Select value={cooperativaId} onValueChange={setCooperativaId}>
                <SelectTrigger id="excecao-cooperativa">
                  <SelectValue placeholder="Selecione a Singular" />
                </SelectTrigger>
                <SelectContent>
                  {singulares.map((scope) => (
                    <SelectItem key={scope.cooperativeId ?? "x"} value={scope.cooperativeId ?? ""}>
                      {scope.cooperativeName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {escopo === "pedido" && (
            <div className="grid gap-2">
              <Label htmlFor="excecao-pedido">ID do pedido</Label>
              <Input
                id="excecao-pedido"
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                placeholder="00000000-0000-0000-0000-000000000000"
              />
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="excecao-de">Válida de</Label>
              <Input
                id="excecao-de"
                type="datetime-local"
                value={validaDe}
                onChange={(event) => setValidaDe(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="excecao-ate">Válida até</Label>
              <Input
                id="excecao-ate"
                type="datetime-local"
                value={validaAte}
                onChange={(event) => setValidaAte(event.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="excecao-limite">Limite de usos (vazio = ilimitado dentro da janela)</Label>
            <Input
              id="excecao-limite"
              type="number"
              min={1}
              value={limiteUsos}
              onChange={(event) => setLimiteUsos(event.target.value)}
              placeholder="Ex.: 3"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="excecao-justificativa">Justificativa (mínimo 30 caracteres)</Label>
            <Textarea
              id="excecao-justificativa"
              rows={3}
              value={justificativa}
              onChange={(event) => setJustificativa(event.target.value)}
              placeholder="Por que a regra precisa ser afastada neste caso."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={solicitar.isPending || Boolean(erro)} onClick={submeter}>
            Registrar exceção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DecisaoDialog({
  excecao,
  aprovar,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  excecao: ExcecaoPolitica | null;
  aprovar: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  return (
    <Dialog open={excecao !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{aprovar ? "Aprovar exceção" : "Rejeitar exceção"}</DialogTitle>
          <DialogDescription>
            {excecao ? rotuloTipo(excecao.tipo) : ""} — validade até {formatDateTime(excecao?.valida_ate ?? null)}.
            {aprovar ? " O motivo é opcional, mas fica na trilha." : " O motivo é obrigatório ao rejeitar."}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={3}
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
          placeholder="Motivo da decisão"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={isPending || (!aprovar && motivo.trim().length < 10)}
            onClick={() => {
              onConfirm(motivo.trim() === "" ? "" : motivo.trim());
              setMotivo("");
            }}
          >
            {aprovar ? "Aprovar" : "Rejeitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RevogarDialog({
  excecao,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  excecao: ExcecaoPolitica | null;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  return (
    <Dialog open={excecao !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Revogar exceção</DialogTitle>
          <DialogDescription>
            A regra volta a valer imediatamente e as solicitações de aprovação pendentes do escopo são
            recalculadas. O histórico é preservado.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={3}
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
          placeholder="Motivo da revogação (mínimo 10 caracteres)"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={isPending || motivo.trim().length < 10}
            onClick={() => {
              onConfirm(motivo.trim());
              setMotivo("");
            }}
          >
            Revogar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PolicyExceptionsCard({
  scopes,
  actorId,
  temAutoridade,
}: {
  scopes: PolicyScope[];
  actorId: string | null;
  temAutoridade: boolean;
}) {
  const [novaAberta, setNovaAberta] = useState(false);
  const [decisao, setDecisao] = useState<{ excecao: ExcecaoPolitica; aprovar: boolean } | null>(null);
  const [revogacao, setRevogacao] = useState<ExcecaoPolitica | null>(null);
  const excecoes = usePolicyExceptions();
  const decidir = useDecidirExcecao();
  const revogar = useRevogarExcecao();
  const expirar = useExpirarExcecoes();
  const agora = new Date();

  const lista = excecoes.data ?? [];
  const pendentes = lista.filter((item) => item.status === "pendente");
  const vigentes = lista.filter((item) => estaVigente(item, agora));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-primary" />
          Exceções governadas
        </CardTitle>
        <CardDescription>
          Desvios da política têm tipo, escopo, validade e limite; quem registra não decide e toda
          concessão recalcula as solicitações de aprovação pendentes do escopo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {excecoes.error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Não foi possível carregar as exceções</AlertTitle>
            <AlertDescription>{(excecoes.error as Error).message}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Clock3 className="h-3 w-3" /> {pendentes.length} aguardando decisão
          </Badge>
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="h-3 w-3" /> {vigentes.length} vigentes
          </Badge>
          <div className="ml-auto flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={expirar.isPending}
              onClick={() =>
                expirar.mutate(undefined, {
                  onSuccess: (total) =>
                    toast.success(
                      total === 0 ? "Nenhuma exceção vencida." : `${total} exceção(ões) expirada(s).`,
                    ),
                  onError: (error: Error) => toast.error(error.message),
                })
              }
            >
              <Ban className="h-3.5 w-3.5" /> Expirar vencidas
            </Button>
            <Button size="sm" className="gap-1" onClick={() => setNovaAberta(true)}>
              <Plus className="h-3.5 w-3.5" /> Registrar exceção
            </Button>
          </div>
        </div>

        {excecoes.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando exceções...</p>
        ) : lista.length === 0 ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Nenhuma exceção registrada</AlertTitle>
            <AlertDescription>
              As regras vigentes estão sendo aplicadas sem desvio em todos os escopos.
            </AlertDescription>
          </Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Escopo</TableHead>
                <TableHead>Janela</TableHead>
                <TableHead>Usos</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lista.map((excecao) => {
                const restantes = usosRestantes(excecao);
                const cooperativa = scopes.find((scope) => scope.cooperativeId === excecao.cooperativa_id);
                return (
                  <TableRow key={excecao.id}>
                    <TableCell className="font-medium">{rotuloTipo(excecao.tipo)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {excecao.escopo === "cooperativa"
                        ? cooperativa?.cooperativeName ?? "Cooperativa"
                        : excecao.escopo === "pa"
                          ? "PA"
                          : `Pedido ${excecao.order_id?.slice(0, 8) ?? "—"}`}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDateTime(excecao.valida_de)} → {formatDateTime(excecao.valida_ate)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {excecao.usos}
                      {restantes === null ? " / ∞" : ` / ${excecao.limite_usos}`}
                    </TableCell>
                    <TableCell>
                      <StatusBadge excecao={excecao} agora={agora} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {podeDecidir(excecao, actorId, temAutoridade) && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => setDecisao({ excecao, aprovar: true })}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1 text-destructive"
                              onClick={() => setDecisao({ excecao, aprovar: false })}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Rejeitar
                            </Button>
                          </>
                        )}
                        {podeRevogar(excecao, actorId, temAutoridade) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="gap-1"
                            onClick={() => setRevogacao(excecao)}
                          >
                            <Ban className="h-3.5 w-3.5" /> Revogar
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <NovaExcecaoDialog
        open={novaAberta}
        scopes={scopes}
        temAutoridade={temAutoridade}
        onOpenChange={setNovaAberta}
      />

      <DecisaoDialog
        excecao={decisao?.excecao ?? null}
        aprovar={decisao?.aprovar ?? true}
        onOpenChange={(open) => !open && setDecisao(null)}
        isPending={decidir.isPending}
        onConfirm={(motivo) => {
          if (!decisao) return;
          decidir.mutate(
            { id: decisao.excecao.id, aprovar: decisao.aprovar, motivo: motivo === "" ? null : motivo },
            {
              onSuccess: () => {
                toast.success(decisao.aprovar ? "Exceção aprovada." : "Exceção rejeitada.");
                setDecisao(null);
              },
              onError: (error: Error) => toast.error(error.message),
            },
          );
        }}
      />

      <RevogarDialog
        excecao={revogacao}
        onOpenChange={(open) => !open && setRevogacao(null)}
        isPending={revogar.isPending}
        onConfirm={(motivo) =>
          revogacao &&
          revogar.mutate(
            { id: revogacao.id, motivo },
            {
              onSuccess: () => {
                toast.success("Exceção revogada e aprovações pendentes recalculadas.");
                setRevogacao(null);
              },
              onError: (error: Error) => toast.error(error.message),
            },
          )
        }
      />
    </Card>
  );
}

export default PolicyExceptionsCard;
