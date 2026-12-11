import { useRef, useState, type ChangeEvent } from 'react';
import { Loader2, Paperclip, Upload, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { validateFile } from '@/lib/security/file-validation';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SOLUTIONS,
  validateIncidentDraft,
  type IncidentCategory,
  type IncidentSolution,
  type IncidentStatus,
} from '@/lib/sicoob/orderIncidents';
import type { SicoobOrderIncident } from '@/hooks/sicoob/useOrderIncidents';

const EVIDENCE_FOLDER = 'order-incidents';
const MAX_EVIDENCES = 5;

async function uploadEvidence(file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  body.append('folder', EVIDENCE_FOLDER);
  const { data, error } = await supabase.functions.invoke('secure-upload', { body });
  if (error) throw error;
  if (!data?.url || typeof data.url !== 'string') throw new Error('URL de upload ausente');
  return data.url;
}

interface OrderIncidentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: { id: string; product_name: string; quantity: number }[];
  onSubmit: (input: {
    categoria: IncidentCategory;
    descricao: string;
    itemId: string | null;
    evidencias: string[];
  }) => void;
  isPending: boolean;
}

export function OrderIncidentDialog({ open, onOpenChange, items, onSubmit, isPending }: OrderIncidentDialogProps) {
  const [categoria, setCategoria] = useState<IncidentCategory | ''>('');
  const [descricao, setDescricao] = useState('');
  const [itemId, setItemId] = useState<string>('none');
  const [evidencias, setEvidencias] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setCategoria('');
    setDescricao('');
    setItemId('none');
    setEvidencias([]);
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    if (evidencias.length + files.length > MAX_EVIDENCES) {
      toast.error(`Envie no máximo ${MAX_EVIDENCES} evidências.`);
      return;
    }
    setIsUploading(true);
    const enviadas: string[] = [];
    for (const file of files) {
      const validation = await validateFile(file, {
        maxSizeMb: 10,
        allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      });
      if (!validation.valid) {
        toast.error(validation.error || 'Arquivo inválido');
        continue;
      }
      try {
        enviadas.push(await uploadEvidence(file));
      } catch (error) {
        console.error('[OrderIncidentDialog] secure-upload falhou', error);
        toast.error('Falha ao enviar evidência');
      }
    }
    if (enviadas.length > 0) setEvidencias((prev) => [...prev, ...enviadas].slice(0, MAX_EVIDENCES));
    setIsUploading(false);
  };

  const handleSubmit = () => {
    const erro = validateIncidentDraft({ categoria, descricao, evidencias });
    if (erro) {
      toast.error(erro);
      return;
    }
    onSubmit({
      categoria: categoria as IncidentCategory,
      descricao: descricao.trim(),
      itemId: itemId === 'none' ? null : itemId,
      evidencias,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) reset(); onOpenChange(next); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar ocorrência</DialogTitle>
          <DialogDescription>
            Use para avaria, falta, troca ou divergência. A ocorrência gera protocolo e fica vinculada ao pedido.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="incident-category">Categoria</Label>
            <Select value={categoria} onValueChange={(value) => setCategoria(value as IncidentCategory)}>
              <SelectTrigger id="incident-category"><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {INCIDENT_CATEGORIES.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="incident-item">Item afetado (opcional)</Label>
            <Select value={itemId} onValueChange={setItemId}>
              <SelectTrigger id="incident-item"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Pedido inteiro</SelectItem>
                {items.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.product_name} ({item.quantity})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="incident-description">Descrição</Label>
            <Textarea
              id="incident-description"
              value={descricao}
              onChange={(event) => setDescricao(event.target.value)}
              rows={4}
              maxLength={4000}
              placeholder="O que chegou diferente do pedido, quantos itens e em que condição."
            />
            <p className="text-xs text-muted-foreground">{descricao.trim().length}/4000 caracteres (mínimo 10).</p>
          </div>

          <div className="space-y-1.5">
            <Label>Evidências ({evidencias.length}/{MAX_EVIDENCES})</Label>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              className="hidden"
              onChange={handleUpload}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={isUploading || evidencias.length >= MAX_EVIDENCES}
            >
              {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Anexar foto ou PDF
            </Button>
            {evidencias.length > 0 && (
              <ul className="space-y-1">
                {evidencias.map((url) => (
                  <li key={url} className="flex items-center justify-between gap-2 text-xs">
                    <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate text-primary underline">
                      <Paperclip className="h-3 w-3 shrink-0" />
                      <span className="truncate">{url.split('/').pop()}</span>
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setEvidencias((prev) => prev.filter((item) => item !== url))}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={isPending || isUploading}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Abrir ocorrência
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface OrderIncidentActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  incident: SicoobOrderIncident | null;
  targetStatus: IncidentStatus | null;
  onSubmit: (input: { solucao: IncidentSolution | null; note: string | null }) => void;
  isPending: boolean;
}

export function OrderIncidentActionDialog({
  open,
  onOpenChange,
  incident,
  targetStatus,
  onSubmit,
  isPending,
}: OrderIncidentActionDialogProps) {
  const [solucao, setSolucao] = useState<IncidentSolution | ''>('');
  const [note, setNote] = useState('');

  const requiresSolution = targetStatus === 'resolvida';
  const requiresNote = targetStatus === 'recusada' || targetStatus === 'reaberta';

  const handleSubmit = () => {
    if (requiresSolution && !solucao) {
      toast.error('Escolha a solução aplicada.');
      return;
    }
    if (requiresNote && note.trim().length < 10) {
      toast.error('Explique o motivo com pelo menos 10 caracteres.');
      return;
    }
    onSubmit({
      solucao: requiresSolution ? (solucao as IncidentSolution) : null,
      note: note.trim() ? note.trim() : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { setSolucao(''); setNote(''); } onOpenChange(next); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Ações da ocorrência</DialogTitle>
          <DialogDescription>
            {incident ? `${incident.protocol ?? 'Ocorrência'} — ${incident.descricao}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {requiresSolution && (
            <div className="space-y-1.5">
              <Label htmlFor="incident-solution">Solução aplicada</Label>
              <Select value={solucao} onValueChange={(value) => setSolucao(value as IncidentSolution)}>
                <SelectTrigger id="incident-solution"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {INCIDENT_SOLUTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="incident-note">
              {requiresNote ? 'Motivo' : 'Observação (opcional)'}
            </Label>
            <Textarea
              id="incident-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder={requiresNote ? 'Por que a ocorrência está sendo recusada ou reaberta.' : 'Registro para o histórico.'}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}