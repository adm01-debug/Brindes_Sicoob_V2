import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useAbrirLote,
  useApontarProducao,
  useCancelarLote,
  useConfirmarMaterial,
  useInspecionarLote,
  useProductionBatches,
} from "@/hooks/sicoob/useProductionBatch";
import {
  ROTULO_LOTE_STATUS,
  apontamentoValido,
  loteAceitaApontamento,
  loteEncerrado,
  materialConfirmado,
  notaInspecaoValida,
  podeAprovarLote,
  quantidadePendente,
  taxaRejeicao,
  type LoteProducao,
} from "@/lib/sicoob/productionBatch";

interface Props {
  orderId: string;
  itemId: string;
  itemNome: string;
  quantidade: number;
  podeGerenciar: boolean;
}

function LinhaResumo({ lote }: { lote: LoteProducao }) {
  const pendente = quantidadePendente(lote);
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Badge variant={lote.status === "rejected" ? "destructive" : "secondary"}>
        {ROTULO_LOTE_STATUS[lote.status]}
      </Badge>
      <span>Lote {lote.batch_number}</span>
      <span>· arte v{lote.art_version ?? "-"}</span>
      <span>· {lote.quantidade_produzida}/{lote.quantidade_planejada} produzidas</span>
      <span>· {lote.quantidade_rejeitada} rejeitadas ({taxaRejeicao(lote)}%)</span>
      {pendente > 0 && <span>· {pendente} pendentes</span>}
    </div>
  );
}

function ApontamentoForm({
  lote,
  onApontar,
  salvando,
}: {
  lote: LoteProducao;
  onApontar: (produzida: number, rejeitada: number) => void;
  salvando: boolean;
}) {
  const [produzida, setProduzida] = useState(String(lote.quantidade_produzida));
  const [rejeitada, setRejeitada] = useState(String(lote.quantidade_rejeitada));
  const prod = Number(produzida) || 0;
  const rej = Number(rejeitada) || 0;
  const valido = apontamentoValido(lote, prod, rej);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`prod-${lote.id}`}>Produzidas</Label>
          <Input
            id={`prod-${lote.id}`}
            type="number"
            min={0}
            value={produzida}
            onChange={(e) => setProduzida(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor={`rej-${lote.id}`}>Rejeitadas</Label>
          <Input
            id={`rej-${lote.id}`}
            type="number"
            min={0}
            value={rejeitada}
            onChange={(e) => setRejeitada(e.target.value)}
          />
        </div>
      </div>
      {!valido && (
        <p className="text-xs text-destructive">
          Somatório passa do planejado ({lote.quantidade_planejada}) ou tem valor inválido.
        </p>
      )}
      <Button size="sm" disabled={!valido || salvando} onClick={() => onApontar(prod, rej)}>
        Salvar apontamento
      </Button>
    </div>
  );
}

function MaterialForm({
  lote,
  onConfirmar,
  salvando,
}: {
  lote: LoteProducao;
  onConfirmar: (material: string, tecnica: string) => void;
  salvando: boolean;
}) {
  const [material, setMaterial] = useState(lote.material);
  const [tecnica, setTecnica] = useState(lote.tecnica);
  const valido = material.trim().length > 0 && tecnica.trim().length > 0;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`mat-${lote.id}`}>Material</Label>
          <Input id={`mat-${lote.id}`} value={material} onChange={(e) => setMaterial(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={`tec-${lote.id}`}>Técnica</Label>
          <Input id={`tec-${lote.id}`} value={tecnica} onChange={(e) => setTecnica(e.target.value)} />
        </div>
      </div>
      <Button size="sm" disabled={!valido || salvando} onClick={() => onConfirmar(material, tecnica)}>
        Confirmar com o fornecedor
      </Button>
    </div>
  );
}

function InspecaoForm({
  lote,
  onInspecionar,
  onCancelar,
  salvando,
}: {
  lote: LoteProducao;
  onInspecionar: (aprovado: boolean, nota: string) => void;
  onCancelar: (motivo: string) => void;
  salvando: boolean;
}) {
  const [nota, setNota] = useState("");
  const ok = notaInspecaoValida(nota);
  const aprovavel = podeAprovarLote(lote);
  return (
    <div className="space-y-2">
      <Textarea
        placeholder="O que foi conferido na peça e na impressão"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
      />
      {!aprovavel && (
        <p className="text-xs text-muted-foreground">
          Aprovar exige a produção completa e nenhuma rejeição. Reprove para abrir ocorrência.
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" disabled={!ok || !aprovavel || salvando} onClick={() => onInspecionar(true, nota)}>
          Aprovar lote
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={!ok || salvando}
          onClick={() => onInspecionar(false, nota)}
        >
          Reprovar e abrir ocorrência
        </Button>
        <Button size="sm" variant="ghost" disabled={!ok || salvando} onClick={() => onCancelar(nota)}>
          Cancelar lote
        </Button>
      </div>
    </div>
  );
}

type LoteAcoes = { orderId: string } & Props;

function AcoesDeAndamento({ lote, p }: { lote: LoteProducao; p: LoteAcoes }) {
  const apontar = useApontarProducao(p.orderId);
  const inspecionar = useInspecionarLote(p.orderId);
  const cancelar = useCancelarLote(p.orderId);
  const salvando = apontar.isPending || inspecionar.isPending || cancelar.isPending;
  const semMovimento = lote.quantidade_produzida + lote.quantidade_rejeitada === 0;
  return (
    <div className="space-y-3">
      <ApontamentoForm
        lote={lote}
        salvando={salvando}
        onApontar={(produzida, rejeitada) => apontar.mutate({ batchId: lote.id, produzida, rejeitada })}
      />
      {!semMovimento && (
        <InspecaoForm
          lote={lote}
          salvando={salvando}
          onInspecionar={(aprovado, nota) => inspecionar.mutate({ batchId: lote.id, aprovado, nota })}
          onCancelar={(motivo) => cancelar.mutate({ batchId: lote.id, motivo })}
        />
      )}
    </div>
  );
}

function CorpoLote({ lote, p }: { lote: LoteProducao; p: LoteAcoes }) {
  const confirmar = useConfirmarMaterial(p.orderId);
  if (!materialConfirmado(lote)) {
    return (
      <MaterialForm
        lote={lote}
        salvando={confirmar.isPending}
        onConfirmar={(material, tecnica) => confirmar.mutate({ batchId: lote.id, material, tecnica })}
      />
    );
  }
  return loteAceitaApontamento(lote.status) ? <AcoesDeAndamento lote={lote} p={p} /> : null;
}

function AcoesDolote({ lote, gerenciar }: { lote: LoteProducao; gerenciar: LoteAcoes }) {
  const [aberto, setAberto] = useState(false);
  if (loteEncerrado(lote.status)) {
    return lote.inspection_note ? (
      <p className="text-xs text-muted-foreground">{lote.inspection_note}</p>
    ) : null;
  }
  if (!aberto) {
    return (
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        {materialConfirmado(lote) ? "Apontar e inspecionar" : "Confirmar material"}
      </Button>
    );
  }
  return <CorpoLote lote={lote} p={gerenciar} />;
}

function AbrirLoteForm({ p }: { p: Props }) {
  const [fornecedor, setFornecedor] = useState("");
  const [material, setMaterial] = useState("");
  const [tecnica, setTecnica] = useState("");
  const abrir = useAbrirLote(p.orderId);
  const valido = fornecedor.trim() && material.trim() && tecnica.trim();
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label htmlFor="lote-forn">Fornecedor</Label>
          <Input id="lote-forn" value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="lote-mat">Material</Label>
          <Input id="lote-mat" value={material} onChange={(e) => setMaterial(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="lote-tec">Técnica</Label>
          <Input id="lote-tec" value={tecnica} onChange={(e) => setTecnica(e.target.value)} />
        </div>
      </div>
      <Button
        size="sm"
        disabled={!valido || abrir.isPending}
        onClick={() =>
          abrir.mutate({
            orderId: p.orderId,
            itemId: p.itemId,
            fornecedor,
            material,
            tecnica,
            quantidadePlanejada: p.quantidade,
          })
        }
      >
        Abrir lote de produção
      </Button>
    </div>
  );
}

export function ProductionBatchCard(props: Props) {
  const { data: lotes = [], isLoading } = useProductionBatches(props.orderId);
  const doItem = lotes.filter((l) => l.order_item_id === props.itemId);
  const emAndamento = doItem.some((l) => !loteEncerrado(l.status));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Produção e qualidade — {props.itemNome}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <p className="text-xs text-muted-foreground">Carregando lotes...</p>}
        {!isLoading && doItem.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Nenhum lote aberto. O lote amarra material, técnica e a arte aprovada vigente.
          </p>
        )}
        {doItem.map((lote) => (
          <div key={lote.id} className="space-y-2 rounded-md border p-3">
            <LinhaResumo lote={lote} />
            {props.podeGerenciar && <AcoesDolote lote={lote} gerenciar={props} />}
          </div>
        ))}
        {props.podeGerenciar && !emAndamento && <AbrirLoteForm p={props} />}
      </CardContent>
    </Card>
  );
}