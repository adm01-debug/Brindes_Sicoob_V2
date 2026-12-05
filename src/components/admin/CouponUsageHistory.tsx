import { useMemo, useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { History, Search } from "lucide-react";
import { useCouponRedemptions } from "@/hooks/admin/useCouponRedemptions";

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function EstadoVazio({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border bg-card p-12 text-center space-y-3">
      <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto">
        <History className="h-6 w-6 text-muted-foreground" />
      </div>
      <div className="text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

/**
 * Aba "Historico" do gerenciador de cupons (ADM-18).
 *
 * Le `coupon_redemptions`, alimentada por `redeem_coupon`. A coluna de total no
 * topo usa a mesma fonte do detalhe, entao nao ha numero calculado na tela.
 */
export function CouponUsageHistory() {
  const { data = [], isLoading, isError, error } = useCouponRedemptions();
  const [busca, setBusca] = useState("");

  const filtradas = useMemo(() => {
    const termo = busca.trim().toUpperCase();
    if (!termo) return data;
    return data.filter(
      (r) => r.code.toUpperCase().includes(termo) || (r.reference ?? "").toUpperCase().includes(termo),
    );
  }, [data, busca]);

  const totalDesconto = useMemo(
    () => filtradas.reduce((soma, r) => soma + Number(r.discount_amount ?? 0), 0),
    [filtradas],
  );

  if (isLoading) {
    return <div className="rounded-md border bg-card p-12 text-center text-sm text-muted-foreground">Carregando historico...</div>;
  }

  if (isError) {
    return (
      <div className="rounded-md border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">Nao foi possivel carregar o historico de uso.</p>
        <p className="text-muted-foreground mt-1">{error instanceof Error ? error.message : "Erro desconhecido"}</p>
      </div>
    );
  }

  if (data.length === 0) {
    return <EstadoVazio>Nenhum cupom foi utilizado ainda. Cada aplicacao de cupom aparece aqui.</EstadoVazio>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por cupom ou referencia..."
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{filtradas.length}</span> uso(s) · desconto concedido{" "}
          <span className="font-medium text-foreground">{brl(totalDesconto)}</span>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cupom</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Desconto</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead>Pedido</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtradas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  Nenhum uso encontrado para "{busca}"
                </TableCell>
              </TableRow>
            ) : (
              filtradas.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono font-bold text-primary">{r.code}</TableCell>
                  <TableCell className="whitespace-nowrap">{dataHora(r.created_at)}</TableCell>
                  <TableCell>{brl(Number(r.discount_amount ?? 0))}</TableCell>
                  <TableCell className="text-muted-foreground">{r.reference || "—"}</TableCell>
                  <TableCell>
                    {r.order_id ? (
                      <Badge variant="outline" className="font-mono text-xs">
                        #{r.order_id.slice(0, 8)}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground text-xs">avulso</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
