function AppliedCoupon({ code, discountAmount, onRemove }: { code: string; discountAmount: number; onRemove: () => void }) {
  return (
    <div className="flex items-center justify-between p-2 border rounded-md bg-primary/5 border-primary/20">
      <div className="flex items-center gap-2"><Ticket className="h-4 w-4 text-primary" /><span className="text-sm font-medium">{code}</span><span className="text-xs text-emerald-600">-{formatCurrency(discountAmount)}</span></div>
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onRemove}><X className="h-3 w-3" /></Button>
    </div>
  );
}

/** Retorno da RPC `redeem_coupon` (migration 20261205140000). */
interface ResgateCupom {
  code: string;
  discount_amount: number;
}

/** Codigos de erro que a RPC `redeem_coupon` devolve. */
const MENSAGENS_RESGATE: Record<string, string> = {
  coupon_not_found: "Cupom invalido ou inexistente",
  coupon_inactive: "Este cupom esta inativo",
  coupon_not_started: "Este cupom ainda nao esta ativo",
  coupon_expired: "Este cupom expirou",
  coupon_min_purchase_not_met: "O valor do carrinho nao atinge o minimo deste cupom",
  coupon_usage_limit_reached: "Este cupom atingiu o limite de uso",
  coupon_not_authenticated: "Entre na sua conta para usar cupons",
  coupon_invalid_subtotal: "Adicione itens ao carrinho antes de aplicar o cupom",
};

function mensagemResgate(error: { message?: string; details?: string } | null): string {
  const bruto = `${error?.message ?? ""} ${error?.details ?? ""}`;
  const achado = Object.keys(MENSAGENS_RESGATE).find((chave) => bruto.includes(chave));
  return (achado ? MENSAGENS_RESGATE[achado] : null) ?? "Nao foi possivel aplicar este cupom";
}

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Ticket, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/hooks/cart/useCart";

function CouponForm({ code, loading, onCodeChange, onApply }: { code: string; loading: boolean; onCodeChange: (code: string) => void; onApply: () => void }) {
  return (
    <div className="flex gap-2">
      <div className="relative flex-1"><Ticket className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="CUPOM" value={code} onChange={(event) => onCodeChange(event.target.value.toUpperCase())} className="pl-9 uppercase" /></div>
      <Button variant="outline" onClick={onApply} disabled={loading || !code}>{loading ? "..." : "Aplicar"}</Button>
    </div>
  );
}

interface CouponInputProps {
  /** Avisa o carrinho quanto de desconto o servidor concedeu (0 = nenhum). */
  onDiscountChange: (discount: number) => void;
}

export function CouponInput({ onDiscountChange }: CouponInputProps) {
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const { subtotal } = useCart();

  // O desconto so vale para o valor que o servidor calculou; se o carrinho mudar,
  // o cupom e revalidado no proximo clique em vez de descontar um valor obsoleto.
  useEffect(() => {
    onDiscountChange(appliedCoupon?.discountAmount ?? 0);
  }, [appliedCoupon, onDiscountChange]);

  useEffect(() => () => onDiscountChange(0), [onDiscountChange]);

  const handleApply = async () => {
    if (!code) return;
    setIsLoading(true);

    try {
      // O resgate e server-side: ele valida janela, minimo e limite, grava o uso
      // em coupon_redemptions e incrementa usage_count na mesma transacao.
      const { data, error } = await supabase.rpc("redeem_coupon" as never, {
        p_code: code,
        p_subtotal: subtotal,
        p_order_id: null,
        p_reference: "carrinho",
      } as never);

      if (error) {
        toast.error(mensagemResgate(error));
        return;
      }

      const retorno = data as ResgateCupom[] | ResgateCupom | null;
      const linha = Array.isArray(retorno) ? retorno[0] : retorno;
      const desconto = Number(linha?.discount_amount ?? 0);
      const codigoServidor = String(linha?.code ?? code);

      setAppliedCoupon({ code: codigoServidor, discountAmount: desconto });
      toast.success(`Cupom ${codigoServidor} aplicado! -${formatCurrency(desconto)}`);
    } catch (err: unknown) {
      toast.error("Erro ao validar cupom");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCode("");
  };

  if (appliedCoupon) {
    return <AppliedCoupon code={appliedCoupon.code} discountAmount={appliedCoupon.discountAmount} onRemove={removeCoupon} />;
  }

  return <CouponForm code={code} loading={isLoading} onCodeChange={setCode} onApply={handleApply} />;
}
