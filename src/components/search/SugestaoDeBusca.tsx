/**
 * PLB-03 — linha "Você quis dizer…" exibida quando a busca volta vazia.
 * O termo digitado é preservado ao lado da sugestão, para o usuário comparar.
 */
import { motion } from 'framer-motion';
import { CornerDownRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SugestaoDeBusca as Sugestao } from '@/utils/search-suggestion';

interface SugestaoDeBuscaProps {
  sugestao: Sugestao;
  onAplicar: (termo: string) => void;
}

export function SugestaoDeBusca({ sugestao, onAplicar }: SugestaoDeBuscaProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <CornerDownRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
      <span>
        Você quis dizer{' '}
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0 py-0 text-sm font-semibold"
          onClick={() => onAplicar(sugestao.sugerido)}
        >
          {sugestao.sugerido}
        </Button>
        ?
      </span>
      <span className="text-xs text-muted-foreground/70">
        {sugestao.motivo === 'sinonimo'
          ? `«${sugestao.original}» é o mesmo que «${sugestao.sugerido}» no catálogo`
          : `«${sugestao.original}» parece um erro de digitação`}
      </span>
    </motion.div>
  );
}
