import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { parseSellerCrmInput, useSellerCrmMap, type SellerCrmLink } from "@/hooks/useSellerCrmMap";

type SellerMap = ReturnType<typeof useSellerCrmMap>;

function LinkRow({ link, save, remove }: { link: SellerCrmLink; save: SellerMap["save"]; remove: SellerMap["remove"] }) {
  const busy = save.isPending || remove.isPending;
  return (
    <li className="flex flex-wrap items-center gap-3 py-2 text-sm">
      <span
        className="h-4 w-4 shrink-0 rounded-full border"
        style={{ backgroundColor: link.color_hex ?? "transparent" }}
        aria-label={link.color_hex ? `Cor do vendedor: ${link.color_hex}` : "Vendedor sem cor definida"}
        title={link.color_hex ?? "Sem cor"}
      />
      <span className="min-w-0 flex-1 truncate">{link.email}</span>
      <span className="text-xs text-muted-foreground">
        {link.user_id ? "Usuário vinculado" : "Sem usuário (e-mail não cadastrado)"}
      </span>
      <Switch
        checked={link.ativo}
        disabled={busy}
        aria-label={`Vínculo ativo para ${link.email}`}
        onCheckedChange={(ativo) => save.mutate({ email: link.email, color_hex: link.color_hex, ativo })}
      />
      <Button variant="ghost" size="icon" aria-label={`Remover ${link.email}`} disabled={busy} onClick={() => remove.mutate(link.email)}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </li>
  );
}

function LinkList({ map }: { map: SellerMap }) {
  const { list, save, remove } = map;
  if (list.isLoading) return <Skeleton className="h-16 w-full" />;
  if (list.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar os vínculos.{" "}
        <button type="button" className="underline" onClick={() => void list.refetch()}>Tentar de novo</button>
      </p>
    );
  }
  const links = list.data ?? [];
  if (!links.length) {
    return <p className="text-sm text-muted-foreground">Nenhum vínculo cadastrado. Orçamentos entram no CRM sem responsável.</p>;
  }
  return <ul className="divide-y">{links.map((link) => <LinkRow key={link.email} link={link} save={save} remove={remove} />)}</ul>;
}

function LinkForm({ save }: { save: SellerMap["save"] }) {
  const [email, setEmail] = useState("");
  const [colorHex, setColorHex] = useState("");

  const submit = () => {
    const parsed = parseSellerCrmInput(email, colorHex);
    if ("error" in parsed) {
      toast.error(parsed.error);
      return;
    }
    save.mutate(parsed.value, {
      onSuccess: () => {
        setEmail("");
        setColorHex("");
      },
    });
  };

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Input className="w-64" type="email" placeholder="e-mail do vendedor" aria-label="E-mail do vendedor" value={email} onChange={(event) => setEmail(event.target.value)} />
      <Input
        className="w-28"
        type="text"
        placeholder="#1E90FF"
        aria-label="Cor do vendedor no CRM (hexadecimal, opcional)"
        value={colorHex}
        onChange={(event) => setColorHex(event.target.value)}
      />
      <Button type="submit" size="sm" disabled={save.isPending}>
        {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Salvar vínculo
      </Button>
    </form>
  );
}

/** Vínculo e-mail do vendedor → responsável no CRM nativo, usado por `sync_quote_to_crm`. */
export function SellerCrmMapPanel() {
  const map = useSellerCrmMap();

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div>
        <p className="text-sm font-medium">Vínculo vendedor ↔ responsável no CRM</p>
        <p className="text-xs text-muted-foreground">
          Define quem aparece como responsável quando o vendedor envia um orçamento ao CRM.
          Vendedor sem vínculo ativo envia o orçamento sem responsável. A cor (hex, opcional)
          identifica o vendedor no painel de negócios.
        </p>
      </div>
      <LinkList map={map} />
      <LinkForm save={map.save} />
    </div>
  );
}