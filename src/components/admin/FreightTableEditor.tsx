import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Truck, RotateCcw, Save, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  DEFAULT_FREIGHT_TABLE,
  FREIGHT_SETTINGS_KEY,
  serializeFreightTable,
  useFreightTable,
  type FreightMethod,
  type FreightTable,
} from "@/hooks/useFreightTable";
import { FREIGHT_METHODS, FREIGHT_METHOD_LABELS } from "@/lib/freight-estimate";

/**
 * Editor da tabela de referencia de frete (PLB-09).
 *
 * Antes deste painel a tabela vivia fixa no codigo: ajustar preco exigia deploy.
 * O valor salvo em `system_settings.freight_table` e o que o kit builder le.
 */
export function FreightTableEditor() {
  const queryClient = useQueryClient();
  const { data: salva, isLoading } = useFreightTable();
  const [table, setTable] = useState<FreightTable>(DEFAULT_FREIGHT_TABLE);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (salva) setTable(salva);
  }, [salva]);

  const alterarPreco = (method: FreightMethod, index: number, price: string) => {
    const valor = Number(price.replace(',', '.'));
    setTable((atual) => ({
      ...atual,
      [method]: atual[method].map((band, i) =>
        i === index ? { ...band, price: Number.isFinite(valor) && valor >= 0 ? valor : band.price } : band,
      ),
    }));
  };

  const alterarTeto = (method: FreightMethod, index: number, maxKg: string) => {
    const valor = Number(maxKg.replace(',', '.'));
    setTable((atual) => ({
      ...atual,
      [method]: atual[method].map((band, i) =>
        i === index && Number.isFinite(valor) && valor > 0 ? { ...band, maxKg: valor } : band,
      ),
    }));
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      const { data: gravadas, error } = await supabase
        .from("system_settings")
        .upsert(
          {
            key: FREIGHT_SETTINGS_KEY,
            value: serializeFreightTable(table),
            description: "Tabela de referencia de frete por peso (PLB-09)",
          },
          { onConflict: "key" },
        )
        .select("key");
      if (error) throw error;
      if (!gravadas || gravadas.length === 0) {
        throw new Error("Nenhuma linha gravada; verifique a permissao de supervisor.");
      }
      await queryClient.invalidateQueries({ queryKey: ["system-settings", FREIGHT_SETTINGS_KEY] });
      toast.success("Tabela de frete atualizada");
    } catch (error) {
      const motivo = error instanceof Error ? error.message : undefined;
      toast.error("Erro ao salvar a tabela de frete", motivo ? { description: motivo } : undefined);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" />
            Tabela de referencia de frete
          </CardTitle>
          <CardDescription>
            Valores usados pelo kit builder quando a transportadora nao tem tarifa cadastrada. O fator por UF continua aplicado por cima.
          </CardDescription>
        </div>
        <Badge variant="outline" className="text-[9px] font-mono">
          {FREIGHT_SETTINGS_KEY}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Carregando tabela salva...</p>
        ) : null}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {FREIGHT_METHODS.map((method) => (
            <FreightMethodTable
              key={method}
              method={method}
              bands={table[method]}
              onPrice={(index, value) => alterarPreco(method, index, value)}
              onMaxKg={(index, value) => alterarTeto(method, index, value)}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border/40 pt-3">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs"
            onClick={() => setTable(DEFAULT_FREIGHT_TABLE)}
            disabled={salvando}
          >
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Restaurar referencia
          </Button>
          <Button size="sm" onClick={salvar} disabled={salvando}>
            {salvando ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}
            Salvar tabela
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface FreightMethodTableProps {
  method: FreightMethod;
  bands: { maxKg: number; price: number }[];
  onPrice: (index: number, value: string) => void;
  onMaxKg: (index: number, value: string) => void;
}

function FreightMethodTable({ method, bands, onPrice, onMaxKg }: FreightMethodTableProps) {
  return (
    <div className="space-y-2 rounded-lg border border-border/40 bg-muted/10 p-3">
      <p className="text-xs font-bold uppercase tracking-tight">{FREIGHT_METHOD_LABELS[method]}</p>
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-2 text-[10px] text-muted-foreground">
          <span>Ate (kg)</span>
          <span>Preco (R$)</span>
        </div>
        {bands.map((band, index) => {
          const aberta = !Number.isFinite(band.maxKg);
          return (
            <div key={`${method}-${index}`} className="grid grid-cols-2 gap-2">
              <Input
                aria-label={`${FREIGHT_METHOD_LABELS[method]} faixa ${index + 1} peso maximo`}
                className="h-8 text-xs"
                value={aberta ? "acima" : String(band.maxKg)}
                disabled={aberta}
                onChange={(event) => onMaxKg(index, event.target.value)}
              />
              <Input
                aria-label={`${FREIGHT_METHOD_LABELS[method]} faixa ${index + 1} preco`}
                className="h-8 text-xs"
                inputMode="decimal"
                value={String(band.price)}
                onChange={(event) => onPrice(index, event.target.value)}
              />
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-muted-foreground">A ultima faixa vale para qualquer peso acima das anteriores.</p>
    </div>
  );
}