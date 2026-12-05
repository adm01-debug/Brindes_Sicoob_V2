import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { LogOut, AlertTriangle, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Alcance = "global" | "cooperativa";
type CooperativaOpcao = { id: string; nome: string };

function LogoutConfirmation({
  value,
  setValue,
  token,
}: {
  value: string;
  setValue: (value: string) => void;
  token: string;
}) {
  return <div className="space-y-3"><div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"><p className="font-medium text-destructive">Esta ação não pode ser desfeita.</p><p className="mt-1 text-muted-foreground text-xs">Todos os vendedores precisarão fazer login novamente. Recomenda-se notificar a equipe antes.</p></div><div><Label htmlFor="confirm">Digite <code className="text-xs bg-muted px-1 rounded">{token}</code> para confirmar</Label><Input id="confirm" value={value} onChange={event => setValue(event.target.value)} placeholder={token} className="font-mono mt-1.5" autoComplete="off" /></div></div>;
}

function SelecaoCooperativa({
  cooperativaId,
  setCooperativaId,
  cooperativas,
}: {
  cooperativaId: string;
  setCooperativaId: (valor: string) => void;
  cooperativas: CooperativaOpcao[];
}) {
  return (
    <div>
      <Label htmlFor="cooperativa">Unidade</Label>
      <Select value={cooperativaId} onValueChange={setCooperativaId}>
        <SelectTrigger id="cooperativa" className="mt-1.5">
          <SelectValue placeholder="Selecione a cooperativa" />
        </SelectTrigger>
        <SelectContent>
          {cooperativas.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function EscolhaAlcance({
  alcance,
  setAlcance,
  cooperativaId,
  setCooperativaId,
  cooperativas,
  onTrocarAlcance,
}: {
  alcance: Alcance;
  setAlcance: (valor: Alcance) => void;
  cooperativaId: string;
  setCooperativaId: (valor: string) => void;
  cooperativas: CooperativaOpcao[];
  onTrocarAlcance: () => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="alcance">Alcance</Label>
        <Select
          value={alcance}
          onValueChange={(v) => {
            setAlcance(v as Alcance);
            onTrocarAlcance();
          }}
        >
          <SelectTrigger id="alcance" className="mt-1.5">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="global">Todos os usuários</SelectItem>
            <SelectItem value="cooperativa">Apenas uma unidade</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {alcance === "cooperativa" && <SelecaoCooperativa cooperativaId={cooperativaId} setCooperativaId={setCooperativaId} cooperativas={cooperativas} />}
    </div>
  );
}

function useCooperativasAtivas(aberto: boolean) {
  const [cooperativas, setCooperativas] = useState<CooperativaOpcao[]>([]);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    supabase
      .from("cooperativas")
      .select("id, nome")
      .eq("is_active", true)
      .order("nome")
      .then(({ data }) => {
        if (ativo) setCooperativas((data ?? []) as CooperativaOpcao[]);
      });
    return () => {
      ativo = false;
    };
  }, [aberto]);

  return cooperativas;
}

function corpoDoPedido(alcance: Alcance, cooperativaId: string) {
  return alcance === "global"
    ? { confirm: "FORCE_LOGOUT_ALL" }
    : { confirm: "FORCE_LOGOUT_COOPERATIVA", scope: "cooperativa", cooperativa_id: cooperativaId };
}

function mensagensDoResultado(alcance: Alcance, result: { signed_out: number; errors: number }) {
  const falhas = result.errors ? `, ${result.errors} falhas` : "";
  return {
    title: alcance === "global" ? "Logout global executado" : "Sessões da unidade revogadas",
    description: `${result.signed_out} sessões revogadas${falhas}.`,
  };
}

async function executarLogout(alcance: Alcance, cooperativaId: string) {
  const { data, error } = await supabase.functions.invoke("force-global-logout", {
    body: corpoDoPedido(alcance, cooperativaId),
  });
  if (error) throw error;
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as { signed_out: number; errors: number };
}

function useForceGlobalLogout() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);
  const [alcance, setAlcance] = useState<Alcance>("global");
  const [cooperativaId, setCooperativaId] = useState("");
  const { toast } = useToast();
  const cooperativas = useCooperativasAtivas(open);
  const tokenEsperado = alcance === "global" ? "FORCE_LOGOUT_ALL" : "FORCE_LOGOUT_COOPERATIVA";
  const isValid = confirmText === tokenEsperado && (alcance === "global" || cooperativaId !== "");

  const handleSubmit = async () => {
    if (!isValid) return;
    setLoading(true);
    try {
      const result = await executarLogout(alcance, cooperativaId);
      toast(mensagensDoResultado(alcance, result));
      setOpen(false);
      setConfirmText("");
      setCooperativaId("");
    } catch (err) {
      toast({
        title: "Erro ao forçar logout",
        description: err instanceof Error ? err.message : "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    open,
    setOpen,
    confirmText,
    setConfirmText,
    loading,
    isValid,
    handleSubmit,
    alcance,
    setAlcance,
    cooperativaId,
    setCooperativaId,
    cooperativas,
  };
}

export function ForceGlobalLogoutDialog() {
  const state = useForceGlobalLogout();

  return (
    <Dialog open={state.open} onOpenChange={state.setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <LogOut className="h-4 w-4 mr-2" />
          Forçar logout global
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" />Forçar logout global</DialogTitle>
          <DialogDescription>Revoga as sessões ativas de todos os usuários ou apenas das pessoas de uma unidade (a sua própria é mantida). Use apenas em resposta a um incidente de segurança.</DialogDescription>
        </DialogHeader>
        <EscolhaAlcance
          alcance={state.alcance}
          setAlcance={state.setAlcance}
          cooperativaId={state.cooperativaId}
          setCooperativaId={state.setCooperativaId}
          cooperativas={state.cooperativas}
          onTrocarAlcance={() => state.setConfirmText("")}
        />
        <LogoutConfirmation
          value={state.confirmText}
          setValue={state.setConfirmText}
          token={state.alcance === "global" ? "FORCE_LOGOUT_ALL" : "FORCE_LOGOUT_COOPERATIVA"}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => state.setOpen(false)} disabled={state.loading}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={state.handleSubmit} disabled={!state.isValid || state.loading}>
            {state.loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <LogOut className="h-4 w-4 mr-2" />}
            {state.alcance === "global" ? "Executar logout global" : "Revogar sessões da unidade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
