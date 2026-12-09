import { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  letrasFaltantesNoOrcamento,
  roteiroDeObjecao,
  type DadosDoOrcamento,
  type RoteiroDeObjecao,
} from '@/lib/sales/roteiro-de-objecao';

interface Props {
  dados: DadosDoOrcamento;
  descontoPercentual: number;
  limiteDeDescontoPercentual: number | null;
  temPrecoStale: boolean;
  disabled?: boolean;
}

function BotaoCopiar({ fala, disabled }: { fala: string; disabled?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(fala);
      setCopiado(true);
      toast.success('Fala copiada');
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error('Não foi possível copiar');
    }
  };
  return (
    <Button size="sm" variant="ghost" onClick={copiar} disabled={disabled}>
      {copiado ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
      {copiado ? 'Copiado' : 'Copiar'}
    </Button>
  );
}

function Roteiro({ roteiro, disabled }: { roteiro: RoteiroDeObjecao; disabled?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium">{roteiro.titulo}</p>
          <p className="text-[10px] text-muted-foreground">{roteiro.play.description}</p>
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0">{roteiro.play.name}</Badge>
      </div>
      <div className="rounded-lg bg-muted/60 p-2.5">
        <p className="text-xs leading-relaxed">“{roteiro.fala}”</p>
      </div>
      <div className="flex justify-end">
        <BotaoCopiar fala={roteiro.fala} disabled={disabled} />
      </div>
    </div>
  );
}

/**
 * Mostra, ao lado do orçamento, a objeção mais provável e a fala pronta para o cooperado usar.
 * A biblioteca de plays vem do copiloto do Zapp; aqui só se escolhe qual cabe neste orçamento.
 */
export function SalesCoachCard(props: Props) {
  const roteiro = roteiroDeObjecao({
    descontoPercentual: props.descontoPercentual,
    limiteDeDescontoPercentual: props.limiteDeDescontoPercentual,
    entregaEm: props.dados.entregaEm,
    temPrecoStale: props.temPrecoStale,
    faltamLetrasBrinde: letrasFaltantesNoOrcamento(props.dados),
  });

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
      <h3 className="font-display font-semibold text-sm flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        Roteiro de objeção
      </h3>
      {roteiro ? (
        <Roteiro roteiro={roteiro} disabled={props.disabled} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Nenhuma objeção prevista para este orçamento: desconto dentro do teto, preço confirmado e
          dados do cliente completos.
        </p>
      )}
    </div>
  );
}