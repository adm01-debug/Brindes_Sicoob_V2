import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuoteCampaign } from '@/hooks/quote/useQuoteCampaign';

/** Radix Select não aceita item com value vazio — este é o sentinela de "sem campanha". */
const SEM_CAMPANHA = 'sem-campanha';

interface QuoteCampaignFieldProps {
  campaignId: string;
  onChange: (campaignId: string) => void;
  disabled?: boolean;
}

export function QuoteCampaignField({ campaignId, onChange, disabled }: QuoteCampaignFieldProps) {
  const { campanhas, carregando, erro } = useQuoteCampaign();
  const selecionada = campanhas.find((c) => c.id === campaignId);

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 space-y-3">
      <h3 className="font-display font-semibold text-sm flex items-center gap-2">
        <span className="text-primary">🎯</span>Campanha
      </h3>
      <Select
        value={campaignId || SEM_CAMPANHA}
        onValueChange={(valor) => onChange(valor === SEM_CAMPANHA ? '' : valor)}
        disabled={disabled || carregando}
      >
        <SelectTrigger className="h-8 text-xs" aria-label="Campanha institucional do orçamento">
          <SelectValue placeholder={carregando ? 'Carregando campanhas…' : 'Sem campanha'} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SEM_CAMPANHA}>Sem campanha</SelectItem>
          {campanhas.map((campanha) => (
            <SelectItem key={campanha.id} value={campanha.id}>
              {campanha.nome} · {format(new Date(`${campanha.data_evento}T12:00:00`), "dd/MM/yyyy", { locale: ptBR })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selecionada && (
        <p className="text-[10px] text-muted-foreground">
          Evento em {format(new Date(`${selecionada.data_evento}T12:00:00`), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
          {selecionada.data_limite_recebimento
            ? ` · recebimento até ${format(new Date(`${selecionada.data_limite_recebimento}T12:00:00`), 'dd/MM/yyyy')}`
            : ''}
        </p>
      )}
      {erro && (
        <p className="text-[10px] text-destructive">
          Não foi possível carregar as campanhas. O orçamento continua salvável sem vínculo.
        </p>
      )}
    </div>
  );
}
