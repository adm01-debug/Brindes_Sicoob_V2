import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bell, Copy, FileText, Loader2, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  useCreateNotificationWebhook,
  useDeleteNotificationWebhook,
  useNotificationWebhooks,
  useTestNotificationWebhook,
  useToggleNotificationWebhook,
  type NotificationWebhook,
  type ResultadoDoTeste,
} from "@/hooks/useNotificationWebhooks";
import {
  DESTINO_FORM_INICIAL,
  MAX_DESTINOS,
  MAX_RETRIES_LIMITE,
  RETRY_DELAY_MAX_SEGUNDOS,
  RETRY_DELAY_MIN_SEGUNDOS,
  descreverTentativas,
  destinoSchema,
  mascararUrl,
  type DestinoFormValues,
} from "@/lib/notification-webhooks";
import { EventsMultiSelect } from "./EventsMultiSelect";
import { NotificationWebhookLogsDialog } from "./NotificationWebhookLogsDialog";

type ErrosDoForm = Partial<Record<keyof DestinoFormValues, string>>;

function mensagemDeErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return "erro desconhecido";
}

function copiar(texto: string) {
  void navigator.clipboard.writeText(texto);
  toast.success("Copiado");
}

/** Primeira mensagem de cada campo, na ordem em que o schema reportou. */
function errosPorCampo(issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>): ErrosDoForm {
  const erros: ErrosDoForm = {};
  for (const issue of issues) {
    const campo = issue.path[0] as keyof DestinoFormValues;
    if (!erros[campo]) erros[campo] = issue.message;
  }
  return erros;
}

type AtualizarCampo = <K extends keyof DestinoFormValues>(campo: K, valor: DestinoFormValues[K]) => void;

interface CamposProps {
  form: DestinoFormValues;
  erros: ErrosDoForm;
  atualizar: AtualizarCampo;
}

function CamposDoDestino({ form, erros, atualizar }: CamposProps) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="nw-name">Nome</Label>
        <Input id="nw-name" value={form.name} onChange={(e) => atualizar("name", e.target.value)} />
        {erros.name && <p className="text-xs text-destructive mt-1">{erros.name}</p>}
      </div>
      <div>
        <Label htmlFor="nw-system">Sistema de destino</Label>
        <Input id="nw-system" value={form.system} onChange={(e) => atualizar("system", e.target.value)} placeholder="ex.: crm, slack, n8n" />
        {erros.system && <p className="text-xs text-destructive mt-1">{erros.system}</p>}
      </div>
      <div>
        <Label htmlFor="nw-url">URL</Label>
        <Input id="nw-url" value={form.url} onChange={(e) => atualizar("url", e.target.value)} placeholder="https://…" />
        {erros.url && <p className="text-xs text-destructive mt-1">{erros.url}</p>}
      </div>
      <div>
        <Label className="block mb-2">Eventos</Label>
        <EventsMultiSelect value={form.events} onChange={(events) => atualizar("events", events)} />
        {erros.events && <p className="text-xs text-destructive mt-1">{erros.events}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="nw-retries">Repetições (0 a {MAX_RETRIES_LIMITE})</Label>
          <Input id="nw-retries" type="number" value={form.max_retries} onChange={(e) => atualizar("max_retries", Number(e.target.value))} />
          {erros.max_retries && <p className="text-xs text-destructive mt-1">{erros.max_retries}</p>}
        </div>
        <div>
          <Label htmlFor="nw-delay">Espera entre tentativas (s)</Label>
          <Input id="nw-delay" type="number" value={form.retry_delay_seconds} onChange={(e) => atualizar("retry_delay_seconds", Number(e.target.value))} />
          {erros.retry_delay_seconds && <p className="text-xs text-destructive mt-1">{erros.retry_delay_seconds}</p>}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Informe de {RETRY_DELAY_MIN_SEGUNDOS} a {RETRY_DELAY_MAX_SEGUNDOS} s. Na prática: {descreverTentativas(form.max_retries, form.retry_delay_seconds)} (a função não pode ficar minutos aberta).
      </p>
      <div className="flex items-start gap-2">
        <Checkbox id="nw-assinar" checked={form.assinar} onCheckedChange={(v) => atualizar("assinar", v === true)} />
        <Label htmlFor="nw-assinar" className="text-sm leading-tight">
          Assinar entregas (HMAC-SHA256 no cabeçalho X-Signature-256). Gera o nome de um segredo; o valor você cadastra em Credenciais e nunca aparece aqui.
        </Label>
      </div>
    </div>
  );
}

function NovoDestinoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [form, setForm] = useState<DestinoFormValues>(DESTINO_FORM_INICIAL);
  const [erros, setErros] = useState<ErrosDoForm>({});
  const criar = useCreateNotificationWebhook();

  const atualizar = <K extends keyof DestinoFormValues>(campo: K, valor: DestinoFormValues[K]) =>
    setForm((atual) => ({ ...atual, [campo]: valor }));

  const enviar = () => {
    const resultado = destinoSchema.safeParse(form);
    if (!resultado.success) {
      setErros(errosPorCampo(resultado.error.issues));
      return;
    }
    setErros({});
    criar.mutate(resultado.data, {
      onSuccess: (destino) => {
        toast.success("Destino criado", {
          description: destino.secret_ref
            ? `Cadastre o valor do segredo ${destino.secret_ref} em Credenciais para as entregas saírem assinadas.`
            : "Sem assinatura: o destino não consegue validar a origem das entregas.",
        });
        setForm(DESTINO_FORM_INICIAL);
        onOpenChange(false);
      },
      onError: (err) => toast.error("Não foi possível criar o destino", { description: mensagemDeErro(err) }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo destino de notificação</DialogTitle>
          <DialogDescription>
            Recebe, por POST em https, os mesmos eventos dos webhooks de saída. Quem acessa Conexões vê e gerencia todos os destinos.
          </DialogDescription>
        </DialogHeader>
        <CamposDoDestino form={form} erros={erros} atualizar={atualizar} />
        <DialogFooter>
          <Button onClick={enviar} disabled={criar.isPending}>
            {criar.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Criar destino
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DestinoTitulo({ destino, ativo }: { destino: NotificationWebhook; ativo: boolean }) {
  return (
    <>
      <div className="font-medium flex items-center gap-2 flex-wrap">
        {destino.name}
        <Badge variant="outline" className="text-[10px]">{destino.system}</Badge>
        {!ativo && (
          <Badge variant="outline" className="text-[10px] bg-destructive/10 text-destructive border-destructive/20">
            Desativado{destino.auto_disabled_at ? " (auto)" : ""}
          </Badge>
        )}
      </div>
      <div className="text-xs text-muted-foreground font-mono truncate">{mascararUrl(destino.url)}</div>
      <div className="flex flex-wrap gap-1 mt-1">
        {destino.events.slice(0, 6).map((evento) => <Badge key={evento} variant="secondary" className="text-xs">{evento}</Badge>)}
        {destino.events.length > 6 && <Badge variant="secondary" className="text-xs">+{destino.events.length - 6}</Badge>}
      </div>
    </>
  );
}

function DestinoEstatisticas({ destino }: { destino: NotificationWebhook }) {
  const total = destino.total_calls ?? 0;
  const falhas = destino.failed_calls ?? 0;
  return (
    <>
      <div className="text-xs text-muted-foreground mt-1">
        ✓ {total - falhas} · ✗ {falhas}
        {destino.consecutive_failures > 0 && <span className="ml-2 text-destructive">· {destino.consecutive_failures} falhas seguidas</span>}
        {destino.last_triggered_at && (
          <span className="ml-2">· último disparo {formatDistanceToNow(new Date(destino.last_triggered_at), { addSuffix: true, locale: ptBR })}</span>
        )}
      </div>
      <div className="text-xs text-muted-foreground">{descreverTentativas(destino.max_retries, destino.retry_delay_seconds)}</div>
    </>
  );
}

function DestinoAssinatura({ destino }: { destino: NotificationWebhook }) {
  const ref = destino.secret_ref;
  return (
    <>
      <div className="text-xs text-muted-foreground flex items-center gap-1">
        {ref ? (
          <>
            Assinatura: segredo <span className="font-mono">{ref}</span>
            <button type="button" aria-label="Copiar nome do segredo" onClick={() => copiar(ref)}>
              <Copy className="h-3 w-3" />
            </button>
          </>
        ) : "Sem assinatura"}
      </div>
      {destino.auto_disabled_reason && <p className="text-[11px] text-destructive mt-1">{destino.auto_disabled_reason}</p>}
    </>
  );
}

function resumirTeste(evento: string, r: ResultadoDoTeste) {
  if (r.success) toast.success(`Teste entregue (HTTP ${r.status_code ?? "?"})`, { description: `Evento ${evento}` });
  else toast.error("Teste não entregue", { description: r.error ?? `HTTP ${r.status_code ?? "sem resposta"}` });
}

interface LinhaProps {
  destino: NotificationWebhook;
  onVerEntregas: () => void;
  onExcluir: () => void;
}

function DestinoLinha({ destino, onVerEntregas, onExcluir }: LinhaProps) {
  const alternar = useToggleNotificationWebhook();
  const testar = useTestNotificationWebhook();
  const ativo = destino.is_active === true;

  const aoAlternar = (proximo: boolean) =>
    alternar.mutate(
      { id: destino.id, ativo: proximo },
      { onError: (err) => toast.error("Não foi possível alterar o destino", { description: mensagemDeErro(err) }) },
    );

  const aoTestar = () => {
    const evento = destino.events[0] ?? "";
    testar.mutate(
      { id: destino.id, evento },
      {
        onSuccess: (r) => resumirTeste(evento, r),
        onError: (err) => toast.error("Falha ao disparar o teste", { description: mensagemDeErro(err) }),
      },
    );
  };

  return (
    <div className="p-3 border border-border rounded-md space-y-2" data-testid="destino-notificacao">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <DestinoTitulo destino={destino} ativo={ativo} />
          <DestinoEstatisticas destino={destino} />
          <DestinoAssinatura destino={destino} />
        </div>
        <Switch checked={ativo} disabled={alternar.isPending} onCheckedChange={aoAlternar} aria-label={`${ativo ? "Desativar" : "Ativar"} ${destino.name}`} />
      </div>
      <div className="flex gap-2 flex-wrap">
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onVerEntregas}>
          <FileText className="h-3 w-3 mr-1" /> Entregas
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={aoTestar} disabled={testar.isPending}>
          {testar.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Send className="h-3 w-3 mr-1" />} Testar
        </Button>
        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={onExcluir} aria-label={`Excluir ${destino.name}`}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

interface ListaProps {
  consulta: ReturnType<typeof useNotificationWebhooks>;
  onNovo: () => void;
  onVerEntregas: (destino: NotificationWebhook) => void;
  onExcluir: (destino: NotificationWebhook) => void;
}

function ListaDeDestinos({ consulta, onNovo, onVerEntregas, onExcluir }: ListaProps) {
  if (consulta.isLoading) {
    return (
      <div className="space-y-2" data-testid="destinos-carregando">
        <Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (consulta.isError) {
    return (
      <div className="rounded border border-destructive/30 bg-destructive/5 p-3 text-sm" role="alert">
        <p className="text-destructive">Não foi possível carregar os destinos: {mensagemDeErro(consulta.error)}</p>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => void consulta.refetch()}>Tentar de novo</Button>
      </div>
    );
  }
  const destinos = consulta.data ?? [];
  if (destinos.length === 0) {
    return (
      <div className="text-center py-6 space-y-2">
        <p className="text-sm text-muted-foreground">Nenhum destino cadastrado.</p>
        <Button size="sm" variant="outline" onClick={onNovo}>
          <Plus className="h-4 w-4 mr-1" /> Cadastrar o primeiro destino
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {destinos.map((destino) => (
        <DestinoLinha key={destino.id} destino={destino} onVerEntregas={() => onVerEntregas(destino)} onExcluir={() => onExcluir(destino)} />
      ))}
    </div>
  );
}

function ConfirmarExclusao({ destino, onClose }: { destino: NotificationWebhook | null; onClose: () => void }) {
  const excluir = useDeleteNotificationWebhook();

  const confirmar = () => {
    if (!destino) return;
    excluir.mutate(destino.id, {
      onSuccess: () => { toast.success("Destino removido"); onClose(); },
      onError: (err) => toast.error("Não foi possível remover", { description: mensagemDeErro(err) }),
    });
  };

  return (
    <AlertDialog open={destino !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover {destino?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            O destino para de receber eventos e o histórico de entregas dele é apagado. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={(e) => { e.preventDefault(); confirmar(); }} disabled={excluir.isPending}>Remover</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function NotificationWebhooksPanel() {
  const consulta = useNotificationWebhooks();
  const [novoAberto, setNovoAberto] = useState(false);
  const [paraExcluir, setParaExcluir] = useState<NotificationWebhook | null>(null);
  const [verEntregas, setVerEntregas] = useState<NotificationWebhook | null>(null);

  const total = consulta.data?.length ?? 0;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5" /> Destinos de notificação</CardTitle>
              <CardDescription>
                Cada evento do sistema também é enviado, assinado, a estes destinos. Cada tentativa fica em “Entregas” por 90 dias. ({total}/{MAX_DESTINOS})
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setNovoAberto(true)} disabled={total >= MAX_DESTINOS}>
              <Plus className="h-4 w-4 mr-1" /> Novo destino
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ListaDeDestinos consulta={consulta} onNovo={() => setNovoAberto(true)} onVerEntregas={setVerEntregas} onExcluir={setParaExcluir} />
        </CardContent>
      </Card>

      <NovoDestinoDialog open={novoAberto} onOpenChange={setNovoAberto} />
      <NotificationWebhookLogsDialog destino={verEntregas} onClose={() => setVerEntregas(null)} />
      <ConfirmarExclusao destino={paraExcluir} onClose={() => setParaExcluir(null)} />
    </>
  );
}
