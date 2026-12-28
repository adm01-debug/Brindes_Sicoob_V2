/**
 * SIC-132 - importacao assistida da distribuicao por destino.
 *
 * Substitui a caixa de texto crua que existia no card: o vendedor carrega a
 * planilha, ve o veredito linha a linha (PA inexistente, data vencida, saldo
 * estourado) e so entao aplica. Nada e gravado enquanto a previa tiver excesso.
 */
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  distributionTemplateRows,
  parseDistributionCsv,
  previewDistributionImport,
  type DistributionItem,
  type DistributionPreview,
  type DistributionPreviewBalance,
  type DistributionPreviewPa,
} from '@/lib/sicoob/orderDistribution';

const getXLSX = () => import('@e965/xlsx');

async function baixarModelo(items: DistributionItem[]) {
  const XLSX = await getXLSX();
  const sheet = XLSX.utils.aoa_to_sheet(distributionTemplateRows(items));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Distribuicao');
  XLSX.writeFile(book, 'distribuicao-por-destino.xlsx');
}

async function lerArquivo(file: File): Promise<string> {
  const extensao = file.name.split('.').pop()?.toLowerCase();
  if (extensao === 'csv' || extensao === 'txt') return file.text();
  if (extensao !== 'xlsx' && extensao !== 'xls') {
    throw new Error('Formato não suportado. Use CSV ou XLSX.');
  }
  const XLSX = await getXLSX();
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const primeiraAba = book.SheetNames[0];
  const sheet = primeiraAba ? book.Sheets[primeiraAba] : undefined;
  if (!sheet) throw new Error('Planilha vazia ou sem abas.');
  // SheetJS monta o CSV delimitado por `;` que o parser de distribuição espera.
  return XLSX.utils.sheet_to_csv(sheet, { FS: ';' });
}

interface Props {
  items: DistributionItem[];
  pas: DistributionPreviewPa[];
  balance: DistributionPreviewBalance[];
  onApply: (preview: DistributionPreview) => void;
  disabled?: boolean;
}

function PreviewRowBadge({ problemas }: { problemas: string[] }) {
  if (problemas.length === 0) {
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        ok
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="gap-1" title={problemas.join(' ')}>
      <AlertTriangle className="h-3 w-3" />
      {problemas.length}
    </Badge>
  );
}

function PreviewTable({ preview }: { preview: DistributionPreview }) {
  return (
    <div className="max-h-56 overflow-y-auto rounded-md border text-xs">
      <table className="w-full">
        <thead className="sticky top-0 bg-muted/60 text-left">
          <tr>
            <th className="px-2 py-1">Linha</th>
            <th className="px-2 py-1">PA</th>
            <th className="px-2 py-1">Produto</th>
            <th className="px-2 py-1 text-right">Qtd</th>
            <th className="px-2 py-1">Situação</th>
          </tr>
        </thead>
        <tbody>
          {preview.rows.map(row => (
            <tr key={`${row.line}-${row.pa_codigo}`} className={row.status === 'erro' ? 'bg-destructive/5' : undefined}>
              <td className="px-2 py-1 tabular-nums">{row.line}</td>
              <td className="px-2 py-1">{row.pa_codigo}</td>
              <td className="px-2 py-1 truncate">{row.pa_nome ?? row.order_item_id.slice(0, 8)}</td>
              <td className="px-2 py-1 text-right tabular-nums">{row.quantity}</td>
              <td className="px-2 py-1"><PreviewRowBadge problemas={row.problemas} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PreviewSummary({ preview }: { preview: DistributionPreview }) {
  const excedidos = preview.saldoPorItem.filter(item => item.excedido);
  return (
    <div className="space-y-1.5">
      <p className="text-xs">
        <strong>{preview.okCount}</strong> linha(s) pronta(s) para importar
        {preview.erroCount > 0 && <> · <span className="text-destructive">{preview.erroCount} com erro</span></>}
        {preview.descartadas.length > 0 && <> · {preview.descartadas.length} ilegível(is)</>}
      </p>
      {preview.descartadas.length > 0 && (
        <ul className="list-disc pl-4 text-xs text-destructive space-y-0.5">
          {preview.descartadas.slice(0, 4).map(erro => <li key={erro}>{erro}</li>)}
        </ul>
      )}
      {excedidos.length > 0 && (
        <p className="text-xs text-destructive">
          Quantidade acima do pedido em: {excedidos.map(item => `${item.product_name} (${-item.saldo})`).join(', ')}.
          Corrija a planilha antes de importar.
        </p>
      )}
    </div>
  );
}

/**
 * Compara a previa exibida com a reavaliacao. Se o veredito de alguma linha
 * mudou, a pessoa esta vendo algo que nao vai acontecer.
 */
function linhasDivergentes(anterior: DistributionPreview, atual: DistributionPreview): string[] {
  const porLinha = new Map(atual.rows.map(row => [row.line, row]));
  const divergentes: string[] = [];
  for (const linha of anterior.rows) {
    const nova = porLinha.get(linha.line);
    if (!nova) continue;
    if (nova.status !== linha.status || nova.quantity !== linha.quantity || nova.pa_codigo !== linha.pa_codigo) {
      divergentes.push(`Linha ${linha.line}: ${nova.problemas[0] ?? 'mudou o saldo do item'}.`);
    }
  }
  return divergentes;
}

function usePreviewImport(items: Props['items'], pas: Props['pas'], balance: Props['balance'], onApply: Props['onApply']) {
  const [csvText, setCsvText] = useState('');
  const [preview, setPreview] = useState<DistributionPreview | null>(null);

  const analisar = () => {
    const resultado = previewDistributionImport({ parsed: parseDistributionCsv(csvText, items), pas, balance });
    setPreview(resultado);
    if (resultado.rows.length === 0 && resultado.descartadas.length > 0) {
      toast.error('Nenhuma linha pôde ser lida.', { description: resultado.descartadas[0] });
    }
  };

  const aplicar = () => {
    if (!preview || preview.okCount === 0 || preview.temExcesso) return;
    // Reavalia com o relogio de agora: a previa pode ter sido feita ontem e a
    // data necessaria ter vencido enquanto a tela estava aberta.
    const revalidado = previewDistributionImport({
      parsed: parseDistributionCsv(csvText, items),
      pas,
      balance,
      agora: new Date(),
    });
    const divergentes = linhasDivergentes(preview, revalidado);
    if (revalidado.okCount === 0 || revalidado.temExcesso || divergentes.length > 0) {
      setPreview(revalidado);
      toast.error('A prévia ficou desatualizada. Confira as linhas novamente antes de importar.', {
        description: divergentes[0],
      });
      return;
    }
    onApply(revalidado);
    setCsvText('');
    setPreview(null);
  };

  const carregarArquivo = async (file: File) => {
    try {
      setCsvText(await lerArquivo(file));
      setPreview(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível ler a planilha.');
    }
  };

  return { csvText, setCsvText, setPreview, preview, analisar, aplicar, carregarArquivo };
}

function ImportActions({
  disabled,
  temTexto,
  preview,
  onArquivo,
  onAnalisar,
  onAplicar,
}: {
  disabled?: boolean;
  temTexto: boolean;
  preview: DistributionPreview | null;
  onArquivo: (file: File) => Promise<void>;
  onAnalisar: () => void;
  onAplicar: () => void;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <input
        id="distribuicao-arquivo"
        type="file"
        accept=".csv,.txt,.xlsx,.xls"
        className="sr-only"
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void onArquivo(file);
        }}
      />
      <Button variant="outline" size="sm" disabled={disabled} asChild>
        <label htmlFor="distribuicao-arquivo" className="cursor-pointer">Carregar arquivo</label>
      </Button>
      <Button variant="outline" size="sm" onClick={onAnalisar} disabled={disabled || !temTexto}>
        Conferir linhas
      </Button>
      <Button size="sm" onClick={onAplicar} disabled={disabled || !preview || preview.okCount === 0 || preview.temExcesso}>
        <Upload className="mr-2 h-4 w-4" />
        Importar {preview?.okCount ?? 0} linha(s)
      </Button>
    </div>
  );
}

export function DistributionImportPanel({ items, pas, balance, onApply, disabled }: Props) {
  const { csvText, setCsvText, setPreview, preview, analisar, aplicar, carregarArquivo } = usePreviewImport(items, pas, balance, onApply);

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Label className="text-xs flex items-center gap-2">
          <FileUp className="h-4 w-4" />
          Importar planilha: codigo_pa; produto; quantidade; data_necessaria; restricoes
        </Label>
        <Button variant="ghost" size="sm" onClick={() => void baixarModelo(items)}>
          <Download className="mr-2 h-4 w-4" />Baixar modelo
        </Button>
      </div>
      <Textarea
        rows={3}
        value={csvText}
        onChange={event => { setCsvText(event.target.value); setPreview(null); }}
        placeholder={'PA001;Caneta Sicoob;50;2027-03-01;Entregar pela manhã'}
      />
      <ImportActions
        disabled={disabled}
        temTexto={csvText.trim().length > 0}
        preview={preview}
        onArquivo={carregarArquivo}
        onAnalisar={analisar}
        onAplicar={aplicar}
      />
      {preview && preview.okCount > 0 && (
        <p className="text-xs text-muted-foreground">
          Atenção: a importação substitui a distribuição atual deste pedido. Os destinos
          existentes que não estiverem na planilha serão removidos.
        </p>
      )}
      {preview && <PreviewSummary preview={preview} />}
      {preview && preview.rows.length > 0 && <PreviewTable preview={preview} />}
    </div>
  );
}
